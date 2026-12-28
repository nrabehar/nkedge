import type {
  FundamentalPolicy,
  FundamentalVerdict,
  ModelParams,
  SignalSettings,
} from '#/signal-engine';

import type { SignalPath } from './signal-path';

export interface SignalView {
  id: string;
  trackId: string;
  model: string;
  instrumentId: string;
  symbol: string;
  resolution: string;
  side: string;
  label: string;
  state: string;
  late: boolean;
  signaledAt: string;
  orderPrice: number | null;
  entryAt: string | null;
  entryPrice: number | null;
  stop: number | null;
  target: number | null;
  exitAt: string | null;
  exitPrice: number | null;
  exitReason: string | null;
  resultPercent: number | null;
  fundamentals: FundamentalVerdict | null;
  revisedAt: string | null;
}

export interface TrackRecord {
  closed: number;
  wins: number;
  netPercent: number;
  profitFactor: number | null;
}

interface SignalTotals {
  closed: number;
  wins: number;
  netPercent: number;
  profitFactor: number | null;
}

export interface RecordSlice extends SignalTotals {
  key: string;
  label: string;
}

export interface SignalRecordView extends SignalTotals {
  open: number;
  averagePercent: number;
  worstDropPercent: number;
  from: string | null;
  to: string | null;
  curve: { time: number; percent: number }[];
  held: SignalTotals;
  late: SignalTotals;
  markets: RecordSlice[];
  strategies: RecordSlice[];
  resolutions: RecordSlice[];
  sides: RecordSlice[];
}

export interface TrackTest {
  status: string;
  trades: number;
  wins: number | null;
  profitFactor: number | null;
  typicalHoldMinutes: number | null;
  longHoldMinutes: number | null;
  certainty: number | null;
  requiredCertainty: number | null;
}

export interface SignalRelease {
  id: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: string;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  unit: string | null;
}

export interface SignalDetailView {
  signal: SignalView;
  published: boolean;
  strategy: { name: string; slug: string };
  test: TrackTest | null;
  path: SignalPath | null;
  releases: SignalRelease[];
}

export interface TrackView {
  id: string;
  model: string;
  strategy: string;
  modelId: string;
  instrumentId: string;
  symbol: string;
  resolution: string;
  status: string;
  reason: string | null;
  costPercent: number | null;
  qualification: unknown;
  qualifiedAt: string | null;
  checkedAt: string | null;
  record: TrackRecord;
  review: { done: number; needed: number } | null;
}

export interface ModelView {
  id: string;
  entryId: string;
  strategy: string;
  name: string;
  params: ModelParams;
  resolutions: string[];
  enabled: boolean;
  fundamentals: FundamentalPolicy;
  tracks: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface StrategyView {
  id: string;
  name: string;
  runnable: boolean;
  problem: string | null;
  params: {
    name: string;
    label: string;
    kind: string;
    defaultValue: unknown;
  }[];
}

export type SettingsView = SignalSettings;
