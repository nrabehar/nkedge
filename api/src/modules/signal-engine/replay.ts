import type {
  BacktestResult,
  Candle,
  OpenTrade,
  OrderSignal,
  Trade,
} from '@nkedge/script';

export type SignalSide = 'long' | 'short';

export interface ReplayTrade {
  side: SignalSide;
  label: string;
  entryAt: number;
  entryPrice: number;
  stop: number | undefined;
  target: number | undefined;
  exitAt: number | undefined;
  exitPrice: number | undefined;
  exitReason: string | undefined;
  resultPercent: number | undefined;
}

export interface ReplayOrder {
  side: SignalSide;
  label: string;
  signaledAt: number;
  price: number;
  stop: number | undefined;
  target: number | undefined;
}

export interface Replay {
  from: number;
  lastCloseAt: number;
  trades: ReplayTrade[];
  orders: ReplayOrder[];
}

const finiteOrNothing = (value: number): number | undefined =>
  Number.isFinite(value) ? value : undefined;

const closedTrade = (trade: Trade, stepMs: number): ReplayTrade => ({
  side: trade.side,
  label: trade.label,
  entryAt: trade.entryTime + stepMs,
  entryPrice: trade.entryPrice,
  stop: undefined,
  target: undefined,
  exitAt: trade.exitTime + stepMs,
  exitPrice: trade.exitPrice,
  exitReason: trade.exitReason,
  resultPercent: trade.pnlPercent * 100,
});

const openTrade = (trade: OpenTrade, stepMs: number): ReplayTrade => ({
  side: trade.side,
  label: trade.label,
  entryAt: trade.entryTime + stepMs,
  entryPrice: trade.entryPrice,
  stop: finiteOrNothing(trade.stop),
  target: finiteOrNothing(trade.target),
  exitAt: undefined,
  exitPrice: undefined,
  exitReason: undefined,
  resultPercent: undefined,
});

const restingOrder = (
  order: OrderSignal,
  candles: readonly Candle[],
  stepMs: number,
): ReplayOrder[] => {
  const price = finiteOrNothing(order.limit) ?? finiteOrNothing(order.trigger);
  const bar = candles[order.bar];
  if (order.action !== 'enter' || !order.side || price === undefined || !bar) {
    return [];
  }
  return [
    {
      side: order.side,
      label: order.label,
      signaledAt: bar.time + stepMs,
      price,
      stop: finiteOrNothing(order.stop),
      target: finiteOrNothing(order.target),
    },
  ];
};

export const readReplay = (
  result: Pick<BacktestResult, 'trades' | 'openTrades' | 'pending'>,
  candles: readonly Candle[],
  stepMs: number,
): Replay => ({
  from: (candles[0]?.time ?? 0) + stepMs,
  lastCloseAt: (candles.at(-1)?.time ?? 0) + stepMs,
  trades: [
    ...result.trades.map((trade) => closedTrade(trade, stepMs)),
    ...result.openTrades.map((trade) => openTrade(trade, stepMs)),
  ],
  orders: result.pending.flatMap((order) =>
    restingOrder(order, candles, stepMs),
  ),
});
