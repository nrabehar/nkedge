import type { JournalSettings } from './journal-settings';
import type { TradeSide } from './trade-math';

export interface AccountView {
  id: string;
  name: string;
  kind: string;
  currency: string;
  startingBalance: number;
  origin: string;
  archived: boolean;
  balance: number;
  openTrades: number;
  closedTrades: number;
  unknownResults: number;
  createdAt: string;
}

export interface ExitView {
  id: string;
  at: string;
  size: number;
  price: number;
  reason: string;
  estimated: boolean;
  rate: number | null;
  result: number | null;
}

export interface TouchedView {
  reason: 'stop' | 'target' | 'signal';
  price: number;
  at: string;
}

export interface TradeSignalView {
  id: string;
  model: string;
  resolution: string;
  state: string;
}

export interface TradeView {
  id: string;
  accountId: string;
  currency: string;
  instrumentId: string | null;
  symbol: string;
  side: TradeSide;
  size: number;
  remaining: number;
  contractSize: number;
  quoteCurrency: string;
  fixedRate: number | null;
  entryAt: string;
  entryPrice: number;
  initialStop: number | null;
  stop: number | null;
  target: number | null;
  follow: boolean;
  touched: TouchedView | null;
  fees: number;
  riskMoney: number | null;
  status: string;
  exitAt: string | null;
  exitPrice: number | null;
  exitReason: string | null;
  result: number | null;
  estimated: boolean;
  notes: string;
  tags: string[];
  source: string;
  signal: TradeSignalView | null;
  exits: ExitView[];
}

export interface ReleaseView {
  title: string;
  subject: string;
  importance: number;
  scheduledAt: string;
}

export interface EconomyPush {
  effect: 'for' | 'against' | 'none';
  score: number;
  proven: boolean;
  drivers: string[];
}

export interface PositionView extends TradeView {
  bid: number | null;
  ask: number | null;
  priceAt: string | null;
  moneyPerPoint: number | null;
  openResult: number | null;
  stopResult: number | null;
  targetResult: number | null;
  economy: EconomyPush | null;
  releases: ReleaseView[];
}

export interface TradesPage {
  total: number;
  page: number;
  limit: number;
  trades: TradeView[];
}

export interface ResultRow {
  id: string;
  symbol: string;
  side: TradeSide;
  entryAt: string;
  exitAt: string;
  result: number;
  fees: number;
  riskMoney: number | null;
  tags: string[];
  source: string;
  model: string | null;
  estimated: boolean;
}

export interface ResultsView {
  currency: string;
  startingBalance: number;
  balanceBefore: number;
  unknownResults: number;
  truncated: boolean;
  trades: ResultRow[];
}

export interface OtherPosition {
  tradeId: string;
  symbol: string;
  side: TradeSide;
  risk: number | null;
  correlation: number | null;
}

export interface TradeContext {
  accountId: string;
  currency: string;
  balance: number;
  balanceComplete: boolean;
  quoteCurrency: string | null;
  rate: number | null;
  rateAt: string | null;
  bid: number | null;
  ask: number | null;
  priceAt: string | null;
  contractSize: number | null;
  dayResult: number;
  others: OtherPosition[];
  economyScore: number | null;
  releases: ReleaseView[];
  settings: JournalSettings;
}

export interface ImportOutcome {
  created: number;
  duplicates: number;
  rows: { status: 'new' | 'duplicate'; instrument: string | null }[];
}
