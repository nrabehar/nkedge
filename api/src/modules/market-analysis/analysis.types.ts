import type { FundamentalVerdict } from '#/signal-engine';
import type { Proof } from './proof';
import type { Level } from './swings';

export type Verdict = 'up' | 'down' | 'neutral' | 'wait';

export interface FrameView {
  resolution: string;
  score: number;
  trend: number;
  momentum: number;
  structure: number;
  stretch: number;
  rsi: number;
  closedAt: string;
}

export interface EconomyView {
  alignment: FundamentalVerdict['alignment'];
  score: number;
  proven: boolean;
  drivers: { title: string; factor: string; value: number }[];
}

export interface AnalysisView {
  instrumentId: string;
  symbol: string;
  verdict: Verdict;
  strong: boolean;
  proven: boolean;
  score: number;
  reason: 'news' | 'economy_against' | null;
  price: number;
  asOf: string;
  frames: FrameView[];
  missing: string[];
  support: Level | null;
  resistance: Level | null;
  economy: EconomyView | null;
  news: { title: string; until: string } | null;
  proof: Proof | null;
}
