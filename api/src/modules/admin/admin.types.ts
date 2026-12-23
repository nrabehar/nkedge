import type { Resolution } from '#/market-data/market-data.types';
import type { CollectionState } from './admin.logic';

export interface SourceView {
  id: string;
  name: string;
  provider: string;
  config: Record<string, string>;
  enabled: boolean;
  instruments: number;
  updatedAt: Date;
}

export interface SecretView {
  name: string;
  hint: string;
  updatedAt: Date;
}

export interface ConnectionResult {
  ok: boolean;
  message?: string;
}

export interface RemoteInstrument {
  symbol: string;
  name: string;
  type: string;
  tradeable: boolean;
  registered: boolean;
}

export interface RegisterResult {
  registered: string[];
  missing: string[];
}

export interface TargetView {
  id: string;
  instrumentId: string;
  symbol: string;
  source: string;
  resolution: Resolution;
  live: boolean;
  since: Date;
  enabled: boolean;
  state: CollectionState;
  coveredFrom: Date | undefined;
  coveredTo: Date | undefined;
  lagSeconds: number | undefined;
  budgetBytes: number | undefined;
  retainedFrom: Date | undefined;
  storedBars: number;
  storedBytes: number;
  storedFrom: Date | undefined;
  storedTo: Date | undefined;
  measuredAt: Date | undefined;
}

export interface StorageView {
  bytes: number;
  bars: number;
  bytesPerBar: number;
  minBudget: number;
  maxBudget: number;
}

export interface InstrumentView {
  id: string;
  symbol: string;
  name: string;
  type: string;
  source: string;
  tradeable: boolean;
}

export interface SignalView {
  id: string;
  closes: number[];
}
