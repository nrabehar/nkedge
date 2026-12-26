import type { ConnectorDescriptor } from '#/macro-sources';

export type ConnectorView = Omit<ConnectorDescriptor, 'presets'> & {
  presetCount: number;
};

export interface SourceHealthView {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  failures: number;
  lastError: string | null;
  nextRunAt: string | null;
  backfilledFrom: string | null;
}

export interface SourceView {
  id: string;
  name: string;
  connector: string;
  kind: string | null;
  config: Record<string, string>;
  enabled: boolean;
  seriesCount: number;
  health: SourceHealthView | null;
  createdAt: string;
  updatedAt: string;
}

export interface SeriesView {
  id: string;
  sourceId: string;
  ref: string;
  name: string;
  subject: string;
  kind: string;
  unit: string;
  enabled: boolean;
  latest: ObservationView | null;
}

export interface ObservationView {
  period: string;
  value: number;
  firstValue: number;
  availableAt: string;
  revisedAt: string | null;
}

export interface EventView {
  id: string;
  code: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: string;
  period: string | null;
  unit: string | null;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  firstActual: number | null;
  actualAt: string | null;
  source: string;
}

export interface DocumentView {
  id: string;
  subject: string;
  title: string;
  url: string;
  kind: string;
  publishedAt: string;
  summary: string | null;
  source: string;
}
