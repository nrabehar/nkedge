import { connectorDescriptor, type ConnectorDescriptor } from '#/macro-sources';
import type {
  ConnectorView,
  DocumentDetailView,
  DocumentView,
  EventView,
  ObservationView,
  SeriesView,
  SourceHealthView,
  SourceStatus,
  SourceView,
  StoredRows,
} from './macro.types';

const iso = (value: Date | null): string | null =>
  value ? value.toISOString() : null;

const textRecord = (value: unknown): Record<string, string> => {
  if (typeof value !== 'object' || value === null) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return Object.fromEntries(entries);
};

export const connectorView = ({
  presets,
  ...descriptor
}: ConnectorDescriptor): ConnectorView => ({
  ...descriptor,
  presetCount: presets?.length ?? 0,
});

interface StateRow {
  lastAttemptAt: Date | null;
  lastSuccessAt: Date | null;
  failures: number;
  lastError: string | null;
  nextRunAt: Date | null;
  backfilledFrom: Date | null;
  startedAt: Date | null;
}

const healthView = (state: StateRow | null): SourceHealthView | null =>
  state
    ? {
        lastAttemptAt: iso(state.lastAttemptAt),
        lastSuccessAt: iso(state.lastSuccessAt),
        failures: state.failures,
        lastError: state.lastError,
        nextRunAt: iso(state.nextRunAt),
        backfilledFrom: iso(state.backfilledFrom),
        startedAt: iso(state.startedAt),
      }
    : null;

export interface SourceRow {
  id: string;
  name: string;
  connector: string;
  config: unknown;
  enabled: boolean;
  pollSeconds: number | null;
  createdAt: Date;
  updatedAt: Date;
  state: StateRow | null;
  _count: { series: number };
}

const STALE_RUN_MS = 15 * 60_000;

export const sourceStatus = (
  enabled: boolean,
  state: StateRow | null,
  now: Date,
): SourceStatus => {
  if (!enabled) return 'paused';
  if (
    state?.startedAt &&
    now.getTime() - state.startedAt.getTime() < STALE_RUN_MS
  )
    return 'running';
  if (!state?.nextRunAt) return 'queued';
  return state.failures > 0 ? 'failing' : 'healthy';
};

export const NO_STORED_ROWS: StoredRows = {
  events: 0,
  observations: 0,
  documents: 0,
};

export const sourceView = (
  row: SourceRow,
  stored: StoredRows = NO_STORED_ROWS,
  now: Date = new Date(),
): SourceView => ({
  id: row.id,
  name: row.name,
  connector: row.connector,
  kind: connectorDescriptor(row.connector)?.kind ?? null,
  config: textRecord(row.config),
  enabled: row.enabled,
  pollSeconds: row.pollSeconds,
  seriesCount: row._count.series,
  health: healthView(row.state),
  status: sourceStatus(row.enabled, row.state, now),
  stored,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export interface ObservationRow {
  period: Date;
  value: number;
  firstValue: number;
  availableAt: Date;
  revisedAt: Date | null;
}

export const observationView = (row: ObservationRow): ObservationView => ({
  period: row.period.toISOString(),
  value: row.value,
  firstValue: row.firstValue,
  availableAt: row.availableAt.toISOString(),
  revisedAt: iso(row.revisedAt),
});

export interface EventRow {
  id: string;
  code: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: Date;
  period: string | null;
  unit: string | null;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  firstActual: number | null;
  actualAt: Date | null;
  source: { name: string };
}

export const eventView = ({ source, ...row }: EventRow): EventView => ({
  ...row,
  scheduledAt: row.scheduledAt.toISOString(),
  actualAt: iso(row.actualAt),
  source: source.name,
});

export interface DocumentRow {
  id: string;
  subject: string;
  title: string;
  url: string;
  kind: string;
  publishedAt: Date;
  summary: string | null;
  source: { name: string };
}

export const documentView = ({
  source,
  ...row
}: DocumentRow): DocumentView => ({
  id: row.id,
  subject: row.subject,
  title: row.title,
  url: row.url,
  kind: row.kind,
  publishedAt: row.publishedAt.toISOString(),
  summary: row.summary,
  source: source.name,
});

export interface SeriesRow {
  id: string;
  sourceId: string;
  ref: string;
  name: string;
  subject: string;
  kind: string;
  unit: string;
  enabled: boolean;
  observations: ObservationRow[];
}

export const seriesView = (row: SeriesRow): SeriesView => ({
  id: row.id,
  sourceId: row.sourceId,
  ref: row.ref,
  name: row.name,
  subject: row.subject,
  kind: row.kind,
  unit: row.unit,
  enabled: row.enabled,
  latest: row.observations[0] ? observationView(row.observations[0]) : null,
});

export const latestObservation = {
  observations: { orderBy: { period: 'desc' }, take: 1 },
} as const;

const BODY_PREVIEW_CHARS = 20_000;

export interface DocumentDetailRow extends DocumentRow {
  seenAt: Date;
  body: string | null;
  bodyError: string | null;
  tones: {
    method: string;
    score: number;
    confidence: number;
    model: string | null;
    computedAt: Date;
  }[];
}

export const documentDetailView = (
  row: DocumentDetailRow,
): DocumentDetailView => ({
  ...documentView(row),
  seenAt: row.seenAt.toISOString(),
  body: row.body?.slice(0, BODY_PREVIEW_CHARS) ?? null,
  bodyTruncated: (row.body?.length ?? 0) > BODY_PREVIEW_CHARS,
  bodyError: row.bodyError,
  tones: row.tones.map((tone) => ({
    method: tone.method,
    score: tone.score,
    confidence: tone.confidence,
    model: tone.model,
    computedAt: tone.computedAt.toISOString(),
  })),
});
