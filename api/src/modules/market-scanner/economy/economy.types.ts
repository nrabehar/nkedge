export type Surprise = 'above' | 'below' | 'equal';

export interface PastRelease {
  at: number;
  actual: number | null;
  expected: number | null;
}

export interface ReleaseMove {
  at: number;
  actual: number | null;
  expected: number | null;
  move: number;
  range: number;
}

export interface ReactionSide {
  cases: number;
  rose: number;
}

export interface ReactionStats {
  cases: number;
  range: number;
  usual: number;
  ratio: number;
  above: ReactionSide;
  below: ReactionSide;
}

export interface StoredReactions {
  minutes: number;
  from: number;
  releases: Record<string, ReactionStats & { title: string }>;
}

export interface ReleaseView {
  id: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: string;
  period: string | null;
  unit: string | null;
  actual: number | null;
  expected: number | null;
  previous: number | null;
  surprise: Surprise | null;
}

export interface ReleaseEffect {
  instrumentId: string;
  symbol: string;
  name: string;
  type: string;
  stats: ReactionStats | null;
}

export interface CalendarEntry extends ReleaseView {
  others: ReleaseView[];
  markets: { id: string; symbol: string }[];
  strongest: { symbol: string; ratio: number; cases: number } | null;
}

export interface ReleaseDetail {
  release: ReleaseView;
  others: ReleaseView[];
  minutes: number;
  minCases: number;
  effects: (ReleaseEffect & { last: ReleaseMove[] })[];
  history: ReleaseView[];
}

export interface NewsView {
  id: string;
  subject: string;
  title: string;
  url: string;
  kind: string;
  publishedAt: string;
  source: string;
  tone: { score: number; method: string } | null;
}
