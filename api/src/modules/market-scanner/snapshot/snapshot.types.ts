import type { AnalysisView } from '#/market-analysis';

export const PERIODS = [
  'hour',
  'day',
  'week',
  'month',
  'quarter',
  'year',
] as const;
export type Period = (typeof PERIODS)[number];

export const RANGE_PERIODS = ['day', 'week', 'month', 'year'] as const;
export type RangePeriod = (typeof RANGE_PERIODS)[number];

export type Lean = 'up' | 'down' | 'flat';

export interface PriceRange {
  high: number;
  low: number;
  place: number;
}

export interface MarketMetrics {
  price: number;
  asOf: number;
  changes: Record<Period, number | null>;
  sparks: Record<Period, number[]>;
  ranges: Record<RangePeriod, PriceRange | null>;
  averages: Record<
    '20' | '50' | '200',
    { value: number; distance: number } | null
  >;
  volatility: {
    hourly: number;
    usual: number;
    ratio: number;
    rank: number;
    days: number;
  } | null;
  speed: number | null;
  streak: number;
  breakout: 'up' | 'down' | null;
}

export interface MarketAdvice extends Pick<
  AnalysisView,
  | 'verdict'
  | 'strong'
  | 'proven'
  | 'reason'
  | 'score'
  | 'support'
  | 'resistance'
> {
  frames: { resolution: string; lean: Lean }[];
  economy: { lean: Lean; proven: boolean } | null;
}

export interface StoredSnapshot extends MarketMetrics {
  pair: { base: string; quote: string } | null;
  advice: MarketAdvice | null;
}
