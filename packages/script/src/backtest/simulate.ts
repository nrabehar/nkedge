import type { AccountView } from '../runtime/context';
import type { OrderSignal } from '../runtime/outputs';
import type { Candle } from '../runtime/value';
import type { StrategySettings } from '../semantic/strategy-settings';
import { curves, riskStats, summarize } from './metrics';
import type {
  BacktestResult,
  ExitReason,
  OpenTrade,
  Trade,
  TradeSide,
} from './types';

const DAY = 86_400_000;

interface Position {
  id: number;
  side: TradeSide;
  label: string;
  entryBar: number;
  entryTime: number;
  entryPrice: number;
  qty: number;
  entryCommission: number;
  stop: number;
  target: number;
  trail: number;
  trailStop: number;
  breakeven: number;
  hold: number;
  best: number;
  favorable: number;
  adverse: number;
}

interface Resting {
  signal: OrderSignal;
  side: TradeSide;
  firstBar: number;
  lastBar: number;
  armed: boolean;
}

interface Fill {
  price: number;
  segment: number;
  slipped: boolean;
}

export interface SimulatorInput {
  candles: readonly Candle[];
  settings: StrategySettings;
  mintick: number;
}

export interface Simulator {
  open: (bar: number) => void;
  close: (bar: number, signals: readonly OrderSignal[]) => void;
  view: (bar: number) => AccountView;
  finish: () => Omit<BacktestResult, 'settings'>;
}

const finite = (value: number): boolean => Number.isFinite(value);

const direction = (side: TradeSide): number => (side === 'long' ? 1 : -1);

const pathOf = (candle: Candle): number[] =>
  candle.high - candle.open <= candle.open - candle.low
    ? [candle.open, candle.high, candle.low, candle.close]
    : [candle.open, candle.low, candle.high, candle.close];

const isResting = (signal: OrderSignal): boolean =>
  signal.action === 'enter' && (finite(signal.limit) || finite(signal.trigger));

const resolve = (order: Resting, path: readonly number[]): Fill | undefined => {
  const sign = direction(order.side);
  const trigger = sign * order.signal.trigger;
  const limit = sign * order.signal.limit;
  const hasLimit = finite(limit);
  let armed = !finite(trigger) || order.armed;
  for (let leg = -1; leg < path.length - 1; leg += 1) {
    const segment = Math.max(leg, 0);
    const start = path[segment] ?? 0;
    const end = leg < 0 ? start : (path[leg + 1] ?? start);
    let from = sign * start;
    const to = sign * end;
    if (!armed) {
      const hit = leg < 0 ? from >= trigger : from < trigger && to >= trigger;
      if (!hit) continue;
      const at = leg < 0 ? from : trigger;
      if (!hasLimit) return { price: sign * at, segment, slipped: true };
      armed = true;
      from = at;
      if (from <= limit) return { price: sign * from, segment, slipped: false };
      if (to <= limit) {
        return { price: order.signal.limit, segment, slipped: false };
      }
      continue;
    }
    if (leg < 0) {
      if (from <= limit) return { price: start, segment, slipped: false };
    } else if (from > limit && to <= limit) {
      return { price: order.signal.limit, segment, slipped: false };
    }
  }
  order.armed = armed;
  return undefined;
};

const levels = (
  position: Position,
): { stop: number; reason: ExitReason; target: number } => {
  const sign = direction(position.side);
  const fixed = position.stop;
  const trail = position.trailStop;
  if (!finite(fixed) && !finite(trail)) {
    return { stop: Number.NaN, reason: 'stop', target: position.target };
  }
  if (!finite(trail)) {
    return { stop: fixed, reason: 'stop', target: position.target };
  }
  if (!finite(fixed)) {
    return { stop: trail, reason: 'trail', target: position.target };
  }
  const trailing = sign * trail > sign * fixed;
  return {
    stop: trailing ? trail : fixed,
    reason: trailing ? 'trail' : 'stop',
    target: position.target,
  };
};

export const createSimulator = (input: SimulatorInput): Simulator => {
  const { candles, settings } = input;
  const slip = settings.slippage * input.mintick;
  const rate = settings.commission / 100;
  const byBar = new Map<number, OrderSignal[]>();
  let cash = settings.capital;
  let positions: Position[] = [];
  let resting: Resting[] = [];
  const trades: Trade[] = [];
  const equity: number[] = [];
  let nextId = 1;
  let exposureBars = 0;
  let wins = 0;
  let losses = 0;
  let lastProfit = 0;
  let peak = settings.capital;
  let day = Number.NaN;
  let dayStart = settings.capital;
  let dayOrders = 0;
  let streak = 0;
  let haltedForDay = false;
  let halted = false;

  const unrealized = (price: number): number =>
    positions.reduce(
      (total, item) =>
        total + direction(item.side) * (price - item.entryPrice) * item.qty,
      0,
    );
  const equityAt = (price: number): number => cash + unrealized(price);
  const exitPrice = (side: TradeSide, price: number): number =>
    side === 'long' ? price - slip : price + slip;
  const entryPrice = (side: TradeSide, price: number): number =>
    side === 'long' ? price + slip : price - slip;

  const close = (
    position: Position,
    quantity: number,
    price: number,
    bar: number,
    reason: ExitReason,
  ): void => {
    const sign = direction(position.side);
    const portion = Math.min(quantity, position.qty);
    if (portion <= 0) return;
    const excursion = sign * (price - position.entryPrice);
    position.favorable = Math.max(position.favorable, excursion);
    position.adverse = Math.max(position.adverse, -excursion);
    const gross = sign * (price - position.entryPrice) * portion;
    const exitCommission = portion * price * rate;
    const share = position.entryCommission * (portion / position.qty);
    cash += gross - exitCommission;
    position.entryCommission -= share;
    const pnl = gross - share - exitCommission;
    trades.push({
      id: trades.length + 1,
      side: position.side,
      label: position.label,
      entryBar: position.entryBar,
      entryTime: position.entryTime,
      entryPrice: position.entryPrice,
      exitBar: bar,
      exitTime: candles[bar]?.time ?? 0,
      exitPrice: price,
      exitReason: reason,
      qty: portion,
      pnl,
      pnlPercent: pnl / (position.entryPrice * portion),
      commission: share + exitCommission,
      runUp: position.favorable * portion,
      drawdown: position.adverse * portion,
      bars: bar - position.entryBar,
    });
    if (pnl > 0) wins += 1;
    else if (pnl < 0) losses += 1;
    lastProfit = pnl;
    streak = pnl < 0 ? streak + 1 : pnl > 0 ? 0 : streak;
    if (settings.maxLossStreak > 0 && streak >= settings.maxLossStreak) {
      haltedForDay = true;
    }
    position.qty -= portion;
    if (position.qty <= 1e-12) {
      positions = positions.filter((item) => item !== position);
    }
  };

  const enter = (
    order: OrderSignal,
    price: number,
    bar: number,
    slipped = true,
  ): Position | undefined => {
    const side = order.side;
    if (!side) return undefined;
    if (halted || haltedForDay) return undefined;
    if (settings.allow !== 'both' && settings.allow !== side) return undefined;
    if (settings.maxDailyOrders > 0 && dayOrders >= settings.maxDailyOrders) {
      return undefined;
    }
    if (equityAt(price) <= 0) return undefined;
    for (const opposite of positions.filter((item) => item.side !== side)) {
      close(
        opposite,
        opposite.qty,
        slipped ? exitPrice(opposite.side, price) : price,
        bar,
        'reverse',
      );
    }
    const open = positions.filter((item) => item.side === side).length;
    if (open >= settings.pyramiding) return undefined;
    const fill = slipped ? entryPrice(side, price) : price;
    const current = equityAt(price);
    const used = positions.reduce(
      (total, item) => total + item.qty * item.entryPrice,
      0,
    );
    const size =
      finite(order.size) && order.size > 0 ? order.size : settings.size;
    const risked =
      finite(order.risk) &&
      order.risk > 0 &&
      finite(order.stop) &&
      order.stop !== fill
        ? (current * order.risk * fill) / (100 * Math.abs(fill - order.stop))
        : Number.NaN;
    const wanted = finite(risked)
      ? risked
      : settings.sizing === 'percent'
        ? (current * size) / 100
        : settings.sizing === 'units'
          ? size * fill
          : size;
    const notional = Math.min(wanted, current * settings.leverage - used);
    if (!(notional > 0) || !(fill > 0)) return undefined;
    const commission = notional * rate;
    cash -= commission;
    const sign = direction(side);
    const position: Position = {
      id: nextId++,
      side,
      label: order.label,
      entryBar: bar,
      entryTime: candles[bar]?.time ?? 0,
      entryPrice: fill,
      qty: notional / fill,
      entryCommission: commission,
      stop: order.stop,
      target: order.target,
      trail: order.trail,
      breakeven: order.breakeven,
      hold: order.hold,
      trailStop:
        finite(order.trail) && order.trail > 0
          ? fill - sign * order.trail
          : Number.NaN,
      best: fill,
      favorable: 0,
      adverse: 0,
    };
    positions.push(position);
    dayOrders += 1;
    return position;
  };

  const execute = (
    signals: readonly OrderSignal[],
    price: number,
    bar: number,
    active: number,
  ): void => {
    for (const signal of signals) {
      if (signal.action === 'cancel') {
        resting = resting.filter(
          (order) => signal.side !== undefined && order.side !== signal.side,
        );
        continue;
      }
      if (signal.action !== 'exit') continue;
      for (const position of positions) {
        if (signal.side && position.side !== signal.side) continue;
        if (signal.named && position.label !== signal.label) continue;
        const percent =
          finite(signal.size) && signal.size > 0 && signal.size < 100
            ? signal.size / 100
            : 1;
        close(
          position,
          position.qty * percent,
          exitPrice(position.side, price),
          bar,
          'signal',
        );
      }
    }
    for (const signal of signals) {
      if (signal.action !== 'enter' || !signal.side) continue;
      if (!isResting(signal)) {
        enter(signal, price, bar);
        continue;
      }
      const side = signal.side;
      resting = resting.filter(
        (order) =>
          !(order.side === side && order.signal.label === signal.label),
      );
      resting.push({
        signal,
        side,
        firstBar: active,
        lastBar: active + signal.expire - 1,
        armed: false,
      });
    }
  };

  const walk = (
    position: Position,
    path: readonly number[],
    bar: number,
  ): void => {
    const sign = direction(position.side);
    const open = path[0] ?? 0;
    const { stop, reason, target } = levels(position);
    const hasStop = finite(stop);
    const hasTarget = finite(target);
    if (hasStop && sign * (open - stop) <= 0) {
      close(
        position,
        position.qty,
        exitPrice(position.side, open),
        bar,
        reason,
      );
      return;
    }
    if (hasTarget && sign * (target - open) <= 0) {
      close(position, position.qty, open, bar, 'target');
      return;
    }
    for (let index = 0; index < path.length - 1; index += 1) {
      const from = path[index] ?? open;
      const to = path[index + 1] ?? from;
      if (from === to) continue;
      const against = sign * (to - from) < 0;
      const low2 = Math.min(from, to);
      const high2 = Math.max(from, to);
      if (against && hasStop && stop >= low2 && stop <= high2) {
        close(
          position,
          position.qty,
          exitPrice(position.side, stop),
          bar,
          reason,
        );
        return;
      }
      if (!against && hasTarget && target >= low2 && target <= high2) {
        close(position, position.qty, target, bar, 'target');
        return;
      }
    }
  };

  const survive = (position: Position, high: number, low: number): void => {
    const sign = direction(position.side);
    const favorable = sign === 1 ? high : low;
    const adverse = sign === 1 ? low : high;
    position.favorable = Math.max(
      position.favorable,
      sign * (favorable - position.entryPrice),
    );
    position.adverse = Math.max(
      position.adverse,
      -sign * (adverse - position.entryPrice),
    );
    if (
      finite(position.breakeven) &&
      position.breakeven > 0 &&
      position.favorable >= position.breakeven &&
      (!finite(position.stop) ||
        sign * position.stop < sign * position.entryPrice)
    ) {
      position.stop = position.entryPrice;
    }
    position.best =
      sign === 1 ? Math.max(position.best, high) : Math.min(position.best, low);
    if (finite(position.trail) && position.trail > 0) {
      const candidate = position.best - sign * position.trail;
      position.trailStop = finite(position.trailStop)
        ? sign === 1
          ? Math.max(position.trailStop, candidate)
          : Math.min(position.trailStop, candidate)
        : candidate;
    }
  };

  const fillResting = (candle: Candle, bar: number): void => {
    if (resting.length === 0) return;
    const path = pathOf(candle);
    const fills = resting
      .filter((item) => item.firstBar <= bar)
      .flatMap((order) => {
        const fill = resolve(order, path);
        return fill ? [{ order, fill }] : [];
      })
      .toSorted((a, b) => a.fill.segment - b.fill.segment);
    for (const { order, fill } of fills) {
      if (!resting.includes(order)) continue;
      const group = order.signal.group;
      resting = resting.filter(
        (item) =>
          item !== order && (group === '' || item.signal.group !== group),
      );
      const position = enter(order.signal, fill.price, bar, fill.slipped);
      if (!position) continue;
      const rest = [fill.price, ...path.slice(fill.segment + 1)];
      walk(position, rest, bar);
      if (positions.includes(position)) {
        survive(position, Math.max(...rest), Math.min(...rest));
      }
    }
    resting = resting.filter((item) => item.lastBar > bar);
  };

  const flatten = (price: number, bar: number, reason: ExitReason): void => {
    for (const position of positions) {
      close(
        position,
        position.qty,
        exitPrice(position.side, price),
        bar,
        reason,
      );
    }
    resting = [];
  };

  const beginBar = (bar: number): void => {
    const candle = candles[bar];
    if (!candle) return;
    const today = Math.floor(candle.time / DAY);
    if (today !== day) {
      day = today;
      dayStart = equityAt(candle.open);
      dayOrders = 0;
      streak = 0;
      haltedForDay = false;
    }
    if (settings.fill === 'nextOpen') {
      const previous = byBar.get(bar - 1);
      if (previous) execute(previous, candle.open, bar, bar);
    }
    for (const position of positions) {
      if (
        finite(position.hold) &&
        position.hold > 0 &&
        bar - position.entryBar >= position.hold
      ) {
        close(
          position,
          position.qty,
          exitPrice(position.side, candle.open),
          bar,
          'time',
        );
      }
    }
    const path = pathOf(candle);
    for (const position of positions) walk(position, path, bar);
    for (const position of positions)
      survive(position, candle.high, candle.low);
    fillResting(candle, bar);
    if (settings.maintenance > 0 && positions.length > 0) {
      const used = positions.reduce(
        (total, item) => total + item.qty * item.entryPrice,
        0,
      );
      const worst = positions.reduce((total, item) => {
        const price = item.side === 'long' ? candle.low : candle.high;
        return (
          total + direction(item.side) * (price - item.entryPrice) * item.qty
        );
      }, cash);
      if (worst < (used * settings.maintenance) / 100) {
        const price = positions[0]?.side === 'long' ? candle.low : candle.high;
        flatten(price, bar, 'margin');
      }
    }
  };

  const finishBar = (bar: number, signals: readonly OrderSignal[]): void => {
    const candle = candles[bar];
    if (!candle) return;
    if (signals.length > 0) byBar.set(bar, [...signals]);
    if (settings.fill === 'close' && signals.length > 0) {
      execute(signals, candle.close, bar, bar + 1);
    }
    if (positions.length > 0) exposureBars += 1;
    let value = equityAt(candle.close);
    if (
      !halted &&
      settings.maxDrawdown > 0 &&
      peak > 0 &&
      ((peak - value) / peak) * 100 >= settings.maxDrawdown
    ) {
      halted = true;
      flatten(candle.close, bar, 'halt');
      value = equityAt(candle.close);
    }
    if (
      !haltedForDay &&
      settings.maxDailyLoss > 0 &&
      dayStart > 0 &&
      ((dayStart - value) / dayStart) * 100 >= settings.maxDailyLoss
    ) {
      haltedForDay = true;
      flatten(candle.close, bar, 'halt');
      value = equityAt(candle.close);
    }
    peak = Math.max(peak, value);
    equity.push(value);
  };

  const view = (bar: number): AccountView => {
    const price = candles[bar]?.close ?? 0;
    const size = positions.reduce(
      (total, item) => total + direction(item.side) * item.qty,
      0,
    );
    const held = positions.reduce((total, item) => total + item.qty, 0);
    const value = equityAt(price);
    const first = positions.reduce<Position | undefined>(
      (best, item) => (!best || item.entryBar < best.entryBar ? item : best),
      undefined,
    );
    return {
      size,
      side: size > 0 ? 'long' : size < 0 ? 'short' : 'flat',
      price:
        held > 0
          ? positions.reduce(
              (total, item) => total + item.entryPrice * item.qty,
              0,
            ) / held
          : Number.NaN,
      profit: unrealized(price),
      bars: first ? bar - first.entryBar : 0,
      count: positions.length,
      equity: value,
      cash: cash,
      netProfit: cash - settings.capital,
      trades: trades.length,
      wins,
      losses,
      lastProfit,
      drawdown: peak > 0 ? (peak - value) / peak : 0,
    };
  };

  const finish = (): Omit<BacktestResult, 'settings'> => {
    const lastCandle = candles[candles.length - 1];
    const lastPrice = lastCandle?.close ?? 0;
    const openTrades: OpenTrade[] = positions.map((position) => ({
      id: position.id,
      side: position.side,
      label: position.label,
      entryBar: position.entryBar,
      entryTime: position.entryTime,
      entryPrice: position.entryPrice,
      qty: position.qty,
      stop: levels(position).stop,
      target: position.target,
      unrealized:
        direction(position.side) *
        (lastPrice - position.entryPrice) *
        position.qty,
      runUp: position.favorable * position.qty,
      drawdown: position.adverse * position.qty,
    }));
    const openProfit = openTrades.reduce(
      (total, item) => total + item.unrealized,
      0,
    );
    const shape = curves(equity, settings.capital);
    const queued =
      settings.fill === 'nextOpen'
        ? (byBar.get(candles.length - 1) ?? []).filter((signal) =>
            signal.action === 'enter'
              ? true
              : signal.action === 'cancel'
                ? resting.some(
                    (item) => !signal.side || item.side === signal.side,
                  )
                : positions.some(
                    (item) => !signal.side || item.side === signal.side,
                  ),
          )
        : [];
    const pending = [...resting.map((item) => item.signal), ...queued];
    return {
      trades,
      openTrades,
      equity,
      drawdown: shape.drawdown,
      metrics: {
        all: summarize(trades),
        long: summarize(trades.filter((trade) => trade.side === 'long')),
        short: summarize(trades.filter((trade) => trade.side === 'short')),
        risk: riskStats({
          candles,
          equity,
          capital: settings.capital,
          exposureBars,
          openProfit,
        }),
      },
      pending,
    };
  };

  return { open: beginBar, close: finishBar, view, finish };
};
