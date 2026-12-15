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
  best: number;
  favorable: number;
  adverse: number;
}

export interface SimulationInput {
  candles: readonly Candle[];
  orders: readonly OrderSignal[];
  settings: StrategySettings;
  mintick: number;
}

const finite = (value: number): boolean => Number.isFinite(value);

const direction = (side: TradeSide): number => (side === 'long' ? 1 : -1);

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

export const simulate = (
  input: SimulationInput,
): Omit<BacktestResult, 'settings'> => {
  const { candles, orders, settings } = input;
  const slip = settings.slippage * input.mintick;
  const rate = settings.commission / 100;
  const byBar = new Map<number, OrderSignal[]>();
  for (const order of orders) {
    const list = byBar.get(order.bar);
    if (list) list.push(order);
    else byBar.set(order.bar, [order]);
  }
  let cash = settings.capital;
  let positions: Position[] = [];
  const trades: Trade[] = [];
  const equity: number[] = [];
  let nextId = 1;
  let exposureBars = 0;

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
    position.qty -= portion;
    if (position.qty <= 1e-12) {
      positions = positions.filter((item) => item !== position);
    }
  };

  const enter = (order: OrderSignal, price: number, bar: number): void => {
    const side = order.side;
    if (!side) return;
    if (equityAt(price) <= 0) return;
    for (const opposite of positions.filter((item) => item.side !== side)) {
      close(
        opposite,
        opposite.qty,
        exitPrice(opposite.side, price),
        bar,
        'reverse',
      );
    }
    const open = positions.filter((item) => item.side === side).length;
    if (open >= settings.pyramiding) return;
    const fill = entryPrice(side, price);
    const current = equityAt(price);
    const used = positions.reduce(
      (total, item) => total + item.qty * item.entryPrice,
      0,
    );
    const size =
      finite(order.size) && order.size > 0 ? order.size : settings.size;
    const wanted =
      settings.sizing === 'percent'
        ? (current * size) / 100
        : settings.sizing === 'units'
          ? size * fill
          : size;
    const notional = Math.min(wanted, current * settings.leverage - used);
    if (!(notional > 0) || !(fill > 0)) return;
    const commission = notional * rate;
    cash -= commission;
    const sign = direction(side);
    positions.push({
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
      trailStop:
        finite(order.trail) && order.trail > 0
          ? fill - sign * order.trail
          : Number.NaN,
      best: fill,
      favorable: 0,
      adverse: 0,
    });
  };

  const execute = (
    signals: readonly OrderSignal[],
    price: number,
    bar: number,
  ): void => {
    for (const signal of signals) {
      if (signal.action !== 'exit') continue;
      for (const position of positions) {
        if (signal.side && position.side !== signal.side) continue;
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
      if (signal.action === 'enter') enter(signal, price, bar);
    }
  };

  const walk = (position: Position, candle: Candle, bar: number): void => {
    const sign = direction(position.side);
    const { open, high, low, close: last } = candle;
    const path =
      high - open <= open - low
        ? [open, high, low, last]
        : [open, low, high, last];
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
    for (let index = 0; index < 3; index += 1) {
      const from = path[index] ?? open;
      const to = path[index + 1] ?? last;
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

  const survive = (position: Position, candle: Candle): void => {
    const sign = direction(position.side);
    const favorable = sign === 1 ? candle.high : candle.low;
    const adverse = sign === 1 ? candle.low : candle.high;
    position.favorable = Math.max(
      position.favorable,
      sign * (favorable - position.entryPrice),
    );
    position.adverse = Math.max(
      position.adverse,
      -sign * (adverse - position.entryPrice),
    );
    position.best =
      sign === 1
        ? Math.max(position.best, candle.high)
        : Math.min(position.best, candle.low);
    if (finite(position.trail) && position.trail > 0) {
      const candidate = position.best - sign * position.trail;
      position.trailStop = finite(position.trailStop)
        ? sign === 1
          ? Math.max(position.trailStop, candidate)
          : Math.min(position.trailStop, candidate)
        : candidate;
    }
  };

  candles.forEach((candle, bar) => {
    if (settings.fill === 'nextOpen') {
      const previous = byBar.get(bar - 1);
      if (previous) execute(previous, candle.open, bar);
    }
    for (const position of positions) walk(position, candle, bar);
    for (const position of positions) survive(position, candle);
    if (settings.fill === 'close') {
      const current = byBar.get(bar);
      if (current) execute(current, candle.close, bar);
    }
    if (positions.length > 0) exposureBars += 1;
    equity.push(equityAt(candle.close));
  });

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
  const pending =
    settings.fill === 'nextOpen'
      ? (byBar.get(candles.length - 1) ?? []).filter(
          (signal) =>
            signal.action === 'enter' ||
            positions.some((item) => !signal.side || item.side === signal.side),
        )
      : [];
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
