import type { FundamentalVerdict } from '#/signal-engine';
import type { Factor } from '#/macro-bias';
import type { EdgeRule } from './edge-rule';
import type { EdgeResult } from './edge-search';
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
  factors: { factor: Factor; value: number }[];
  drivers: { title: string; factor: string; value: number }[];
}

export interface EdgeView {
  status: EdgeResult['status'];
  computedAt: string;
  trials: number;
  rule: Pick<EdgeRule, 'style' | 'economy'> | null;
  horizonMinutes: number | null;
  search: Proof | null;
  unseen: Proof | null;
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
  edge: EdgeView | null;
  adopted: boolean;
}
