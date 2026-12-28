export type TradeSide = 'long' | 'short';

export interface TradeTerms {
  side: TradeSide;
  size: number;
  contractSize: number;
  entryPrice: number;
}

export interface ExitFacts {
  at: Date;
  size: number;
  price: number;
  reason: string;
  estimated: boolean;
  result: number | null;
}

export interface TradeTotals {
  status: 'open' | 'closed';
  remaining: number;
  exitAt: Date | null;
  exitPrice: number | null;
  exitReason: string | null;
  estimated: boolean;
  result: number | null;
}

const SIZE_TOLERANCE = 1e-9;

export const sideOf = (text: string): TradeSide =>
  text === 'short' ? 'short' : 'long';

export const direction = (side: TradeSide): 1 | -1 =>
  side === 'long' ? 1 : -1;

const clean = (value: number): number => Math.round(value * 1e8) / 1e8;

export const profit = (
  terms: Omit<TradeTerms, 'size'>,
  size: number,
  price: number,
  rate: number | null,
): number | null =>
  rate === null
    ? null
    : clean(
        direction(terms.side) *
          (price - terms.entryPrice) *
          size *
          terms.contractSize *
          rate,
      );

export const riskMoney = (
  terms: TradeTerms,
  stop: number | null,
  rate: number | null,
): number | null => {
  if (stop === null) return null;
  const loss = profit(terms, terms.size, stop, rate);
  return loss === null || loss >= 0 ? null : -loss;
};

const LEAST_MOVE = 0.05;

export const impliedRisk = (
  terms: TradeTerms,
  stop: number | null,
  exits: readonly Pick<ExitFacts, 'size' | 'price' | 'result'>[],
): number | null => {
  const distance = riskMoney({ ...terms, contractSize: 1 }, stop, 1);
  if (distance === null) return null;
  const moved = (exit: Pick<ExitFacts, 'price'>): number =>
    direction(terms.side) * (exit.price - terms.entryPrice);
  const widest = exits
    .toSorted((a, b) => Math.abs(moved(b)) - Math.abs(moved(a)))
    .at(0);
  if (!widest || widest.result === null) return null;
  const move = moved(widest);
  const perPoint = widest.result / (move * widest.size);
  const readable =
    Math.abs(move) * terms.size >= distance * LEAST_MOVE &&
    Number.isFinite(perPoint) &&
    perPoint > 0;
  return readable ? clean(distance * perPoint) : null;
};

export const levelsProblem = (
  side: TradeSide,
  stop: number | null,
  target: number | null,
): string | undefined =>
  stop !== null && target !== null && (target - stop) * direction(side) <= 0
    ? 'stop_beyond_target'
    : undefined;

export const totalsOf = (
  size: number,
  exits: readonly ExitFacts[],
  fees: number,
): TradeTotals => {
  const closed = exits.reduce((sum, exit) => sum + exit.size, 0);
  const remaining = size - closed;
  const done = exits.length > 0 && remaining <= size * SIZE_TOLERANCE;
  const last = exits.toSorted((a, b) => a.at.getTime() - b.at.getTime()).at(-1);
  const complete = exits.every((exit) => exit.result !== null);
  return {
    status: done ? 'closed' : 'open',
    remaining: done ? 0 : clean(remaining),
    exitAt: done ? (last?.at ?? null) : null,
    exitPrice:
      closed > 0
        ? exits.reduce((sum, exit) => sum + exit.size * exit.price, 0) / closed
        : null,
    exitReason: done ? (last?.reason ?? null) : null,
    estimated: exits.some((exit) => exit.estimated),
    result: complete
      ? clean(exits.reduce((sum, exit) => sum + (exit.result ?? 0), 0) - fees)
      : null,
  };
};
