import type { Candle } from '../runtime/value';
import type { RiskStats, Trade, TradeStats } from './types';

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;

const streak = (trades: readonly Trade[], winning: boolean): number => {
  let best = 0;
  let current = 0;
  for (const trade of trades) {
    current = trade.pnl > 0 === winning && trade.pnl !== 0 ? current + 1 : 0;
    if (current > best) best = current;
  }
  return best;
};

export const summarize = (trades: readonly Trade[]): TradeStats => {
  const winners = trades.filter((trade) => trade.pnl > 0);
  const losers = trades.filter((trade) => trade.pnl < 0);
  const grossProfit = sum(winners.map((trade) => trade.pnl));
  const grossLoss = Math.abs(sum(losers.map((trade) => trade.pnl)));
  const averageWin = mean(winners.map((trade) => trade.pnl));
  const averageLoss = mean(losers.map((trade) => Math.abs(trade.pnl)));
  const pnls = trades.map((trade) => trade.pnl);
  return {
    trades: trades.length,
    winners: winners.length,
    losers: losers.length,
    netProfit: grossProfit - grossLoss,
    grossProfit,
    grossLoss,
    profitFactor:
      grossLoss === 0
        ? grossProfit === 0
          ? 0
          : Number.POSITIVE_INFINITY
        : grossProfit / grossLoss,
    percentProfitable: trades.length === 0 ? 0 : winners.length / trades.length,
    averageTrade: mean(pnls),
    averageWin,
    averageLoss,
    payoffRatio:
      averageLoss === 0
        ? averageWin === 0
          ? 0
          : Number.POSITIVE_INFINITY
        : averageWin / averageLoss,
    largestWin: pnls.length === 0 ? 0 : Math.max(0, ...pnls),
    largestLoss: pnls.length === 0 ? 0 : Math.min(0, ...pnls),
    maxConsecutiveWins: streak(trades, true),
    maxConsecutiveLosses: streak(trades, false),
    averageBars: mean(trades.map((trade) => trade.bars)),
    averageBarsWinners: mean(winners.map((trade) => trade.bars)),
    averageBarsLosers: mean(losers.map((trade) => trade.bars)),
    commission: sum(trades.map((trade) => trade.commission)),
  };
};

const DAY = 86_400_000;
const YEAR = 365.25 * DAY;

const dailyReturns = (
  equity: readonly number[],
  candles: readonly Candle[],
): number[] => {
  const closes: number[] = [];
  let day = -1;
  equity.forEach((value, index) => {
    const bucket = Math.floor((candles[index]?.time ?? 0) / DAY);
    if (bucket === day) closes[closes.length - 1] = value;
    else {
      closes.push(value);
      day = bucket;
    }
  });
  const returns: number[] = [];
  for (let index = 1; index < closes.length; index += 1) {
    const previous = closes[index - 1] ?? 0;
    const value = closes[index] ?? 0;
    if (previous > 0) returns.push(value / previous - 1);
  }
  return returns;
};

export const curves = (
  equity: readonly number[],
  capital: number,
): { drawdown: number[]; maxDrawdown: number; maxPercent: number } => {
  const drawdown: number[] = [];
  let peak = capital;
  let maxDrawdown = 0;
  let maxPercent = 0;
  for (const value of equity) {
    if (value > peak) peak = value;
    const down = peak - value;
    const percent = peak > 0 ? down / peak : 0;
    drawdown.push(percent);
    if (down > maxDrawdown) maxDrawdown = down;
    if (percent > maxPercent) maxPercent = percent;
  }
  return { drawdown, maxDrawdown, maxPercent };
};

const runUp = (
  equity: readonly number[],
  capital: number,
): { amount: number; percent: number } => {
  let trough = capital;
  let amount = 0;
  let percent = 0;
  for (const value of equity) {
    if (value < trough) trough = value;
    const up = value - trough;
    if (up > amount) amount = up;
    if (trough > 0 && up / trough > percent) percent = up / trough;
  }
  return { amount, percent };
};

export const riskStats = (input: {
  candles: readonly Candle[];
  equity: readonly number[];
  capital: number;
  exposureBars: number;
  openProfit: number;
}): RiskStats => {
  const { candles, equity, capital } = input;
  const final = equity[equity.length - 1] ?? capital;
  const first = candles[0];
  const last = candles[candles.length - 1];
  const years = first && last ? Math.max(0, last.time - first.time) / YEAR : 0;
  const returns = dailyReturns(equity, candles);
  const average = mean(returns);
  const deviation = Math.sqrt(
    mean(returns.map((value) => (value - average) ** 2)),
  );
  const downside = Math.sqrt(
    mean(returns.map((value) => Math.min(value, 0) ** 2)),
  );
  const perYear = years > 0 ? returns.length / years : 0;
  const scale = Math.sqrt(perYear);
  const drawdown = curves(equity, capital);
  const up = runUp(equity, capital);
  return {
    initialCapital: capital,
    finalEquity: final,
    totalReturn: capital > 0 ? final / capital - 1 : 0,
    annualizedReturn:
      years >= 0.1 && final > 0 && capital > 0
        ? (final / capital) ** (1 / years) - 1
        : undefined,
    buyAndHold:
      first && last && first.open > 0 ? last.close / first.open - 1 : 0,
    maxDrawdown: drawdown.maxDrawdown,
    maxDrawdownPercent: drawdown.maxPercent,
    maxRunUp: up.amount,
    maxRunUpPercent: up.percent,
    sharpe:
      deviation > 0 && perYear > 0 ? (average / deviation) * scale : undefined,
    sortino:
      downside > 0 && perYear > 0 ? (average / downside) * scale : undefined,
    exposure: candles.length === 0 ? 0 : input.exposureBars / candles.length,
    openProfit: input.openProfit,
  };
};
