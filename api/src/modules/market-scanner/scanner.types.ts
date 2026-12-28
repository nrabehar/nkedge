import type { MarketProfile } from './profile/profile.types';
import type { CurrencyStrength } from './profile/currency-strength';
import type { TradingClock } from './profile/trading-state';
import type {
  MarketAdvice,
  MarketMetrics,
  Period,
} from './snapshot/snapshot.types';
import type { Movement } from './snapshot/movement';
import type { ReactionStats } from './economy/economy.types';
import type { ViewQuery } from './views/conditions';

export interface NextRelease {
  id: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: string;
}

export interface MarketRow {
  id: string;
  symbol: string;
  name: string;
  type: string;
  clock: TradingClock;
  metrics: MarketMetrics | null;
  movement: Movement | null;
  advice: MarketAdvice | null;
  news: { next: NextRelease | null } | null;
}

type MarketRowView = Omit<MarketRow, 'metrics'> & {
  metrics: (Omit<MarketMetrics, 'sparks'> & { spark: number[] }) | null;
};

export interface MarketBoard {
  computedAt: string | null;
  refreshSeconds: number;
  markets: MarketRowView[];
}

export interface ViewSummary {
  id: string;
  name: string | null;
  query: ViewQuery;
  count: number;
}

export interface ScanResult {
  matches: string[];
  unknown: string[];
}

export interface TopRelease extends ReactionStats {
  title: string;
  subject: string;
}

export interface MarketDetail {
  market: MarketRow;
  pair: { base: string; quote: string } | null;
  profile: MarketProfile | null;
  links: {
    id: string;
    symbol: string;
    name: string;
    type: string;
    value: number;
    days: number;
  }[];
  linkDays: number;
  topReleases: TopRelease[] | null;
  reactionMinutes: number;
}

export interface Comparison {
  markets: { id: string; symbol: string; name: string; type: string }[];
  pairs: { a: string; b: string; value: number; days: number }[];
  linkDays: number;
  strength: {
    periods: Record<Period, CurrencyStrength[]>;
    currencies: number;
    needed: number;
  };
}

interface ScannedList extends ScanResult {
  id: string;
  name: string | null;
  asks: string;
}

export interface ScannedLists {
  computedAt: number | null;
  markets: Map<string, string>;
  lists: Map<string, ScannedList>;
}
