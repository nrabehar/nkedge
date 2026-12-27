const CONNECTOR_KINDS = ['calendar', 'series', 'documents'] as const;
type ConnectorKind = (typeof CONNECTOR_KINDS)[number];

export const SERIES_KINDS = [
  'policy_rate',
  'short_rate',
  'yield',
  'volatility',
  'credit_spread',
  'positioning',
  'policy_expectation',
  'uncertainty',
  'liquidity',
  'funding',
  'nowcast',
  'other',
] as const;
type SeriesKind = (typeof SERIES_KINDS)[number];

const DOCUMENT_KINDS = [
  'decision',
  'statement',
  'minutes',
  'speech',
  'press',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export type Importance = 0 | 1 | 2 | 3;

interface ConnectorField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
  default?: string;
}

export interface SeriesPreset {
  ref: string;
  name: string;
  subject: string;
  kind: SeriesKind;
  unit: string;
}

export interface ConnectorDescriptor {
  type: string;
  label: string;
  kind: ConnectorKind;
  site: string;
  fields: readonly ConnectorField[];
  pollSeconds: number;
  minIntervalMs: number;
  publicationLagHours: number;
  historyFrom?: string;
  liveActuals?: boolean;
  presets?: readonly SeriesPreset[];
}

export interface CalendarEvent {
  externalId: string;
  code: string;
  title: string;
  subject: string;
  importance: Importance;
  scheduledAt: Date;
  period: string | null;
  unit: string | null;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
}

export interface Observation {
  period: Date;
  value: number;
  availableAt?: Date;
}

export interface SourceDocument {
  externalId: string;
  title: string;
  url: string;
  kind: DocumentKind;
  publishedAt: Date;
  summary: string | null;
}

export interface CalendarConnector {
  kind: 'calendar';
  maxWindowDays: number;
  events(from: Date, to: Date): Promise<CalendarEvent[]>;
}

export interface SeriesConnector {
  kind: 'series';
  observations(ref: string, since: Date | undefined): Promise<Observation[]>;
}

export interface DocumentsConnector {
  kind: 'documents';
  documents(): Promise<SourceDocument[]>;
}

export type Connector =
  | CalendarConnector
  | SeriesConnector
  | DocumentsConnector;
