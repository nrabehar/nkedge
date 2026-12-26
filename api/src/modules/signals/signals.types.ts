import type {
  FundamentalPolicy,
  FundamentalVerdict,
  ModelParams,
  SignalSettings,
} from '#/signal-engine';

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

export interface TrackView {
  id: string;
  model: string;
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
