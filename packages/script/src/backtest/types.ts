import type { OrderSignal } from '../runtime/outputs';
import type { StrategySettings } from '../semantic/strategy-settings';

export type TradeSide = 'long' | 'short';
export type ExitReason =
  | 'signal'
  | 'stop'
  | 'target'
  | 'trail'
  | 'reverse'
  | 'time'
  | 'halt'
  | 'margin';

export interface Trade {
  id: number;
  side: TradeSide;
  label: string;
  entryBar: number;
  entryTime: number;
  entryPrice: number;
  exitBar: number;
  exitTime: number;
  exitPrice: number;
  exitReason: ExitReason;
  qty: number;
  pnl: number;
  pnlPercent: number;
  commission: number;
  runUp: number;
  drawdown: number;
  bars: number;
}

export interface OpenTrade {
  id: number;
  side: TradeSide;
  label: string;
  entryBar: number;
  entryTime: number;
  entryPrice: number;
  qty: number;
  stop: number;
  target: number;
  unrealized: number;
  runUp: number;
  drawdown: number;
}

export interface TradeStats {
  trades: number;
  winners: number;
  losers: number;
  netProfit: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  percentProfitable: number;
  averageTrade: number;
  averageWin: number;
  averageLoss: number;
  payoffRatio: number;
  largestWin: number;
  largestLoss: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  averageBars: number;
  averageBarsWinners: number;
  averageBarsLosers: number;
  commission: number;
}

export interface RiskStats {
  initialCapital: number;
  finalEquity: number;
  totalReturn: number;
  annualizedReturn: number | undefined;
  buyAndHold: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  maxRunUp: number;
  maxRunUpPercent: number;
  sharpe: number | undefined;
  sortino: number | undefined;
  exposure: number;
  openProfit: number;
}

export interface BacktestMetrics {
  all: TradeStats;
  long: TradeStats;
  short: TradeStats;
  risk: RiskStats;
}

export interface BacktestResult {
  settings: StrategySettings;
  trades: Trade[];
  openTrades: OpenTrade[];
  equity: number[];
  drawdown: number[];
  metrics: BacktestMetrics;
  pending: OrderSignal[];
}
