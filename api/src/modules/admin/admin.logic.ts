import {
  stepMs as resolutionStepMs,
  type InstrumentInfo,
  type Resolution,
  collectableResolutions,
  type ProviderDescriptor,
} from '#/market-data';

const SECRET_REFERENCE = /^\{\{secret:[A-Za-z0-9_.-]+\}\}$/;

export const plainSecretFields = (
  descriptor: ProviderDescriptor,
  config: Readonly<Record<string, unknown>>,
): string[] =>
  descriptor.fields
    .filter((field) => field.secret)
    .map((field) => field.key)
    .filter((key) => {
      const value = config[key];
      return (
        value !== undefined &&
        (typeof value !== 'string' || !SECRET_REFERENCE.test(value))
      );
    });

export const missingFields = (
  descriptor: ProviderDescriptor,
  config: Readonly<Record<string, unknown>>,
): string[] =>
  descriptor.fields
    .filter((field) => field.required && config[field.key] === undefined)
    .map((field) => field.key);

export const unknownFields = (
  descriptor: ProviderDescriptor,
  config: Readonly<Record<string, unknown>>,
): string[] => {
  const known = new Set(descriptor.fields.map((field) => field.key));
  return Object.keys(config).filter((key) => !known.has(key));
};

export const unsupportedResolutions = (
  descriptor: ProviderDescriptor,
  resolutions: readonly string[],
): string[] => {
  const supported = new Set(collectableResolutions(descriptor));
  return resolutions.filter((code) => !supported.has(code));
};

export const secretNames = (value: unknown): string[] => {
  const names = new Set<string>();
  const visit = (item: unknown): void => {
    if (typeof item === 'string') {
      for (const match of item.matchAll(/\{\{secret:([A-Za-z0-9_.-]+)\}\}/g)) {
        names.add(match[1] ?? '');
      }
    } else if (Array.isArray(item)) {
      item.forEach(visit);
    } else if (typeof item === 'object' && item !== null) {
      Object.values(item).forEach(visit);
    }
  };
  visit(value);
  return [...names];
};

export const matchSymbols = (
  wanted: readonly string[],
  remote: readonly InstrumentInfo[],
): { found: InstrumentInfo[]; missing: string[] } => {
  const bySymbol = new Map(
    remote.map((item) => [item.symbol.toUpperCase(), item] as const),
  );
  const found: InstrumentInfo[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const symbol of wanted.map((item) => item.trim())) {
    const key = symbol.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const match = bySymbol.get(key);
    if (match) found.push(match);
    else missing.push(symbol);
  }
  return { found, missing };
};

export const targetRows = (
  instrumentIds: readonly string[],
  resolutions: readonly Resolution[],
  since: Date,
): { instrumentId: string; resolution: Resolution; since: Date }[] =>
  [...new Set(instrumentIds)].flatMap((instrumentId) =>
    [...new Set(resolutions)].map((resolution) => ({
      instrumentId,
      resolution,
      since,
    })),
  );

export type CollectionState =
  | 'disabled'
  | 'pending'
  | 'backfilling'
  | 'lagging'
  | 'ok';

export interface CoverageSummary {
  intervals: number;
  firstFrom: Date;
  lastTo: Date;
}

export interface StatusInput {
  enabled: boolean;
  sourceEnabled: boolean;
  resolution: Resolution;
  since: Date;
  coverage: CoverageSummary | undefined;
}

export interface TargetStatus {
  state: CollectionState;
  coveredFrom: Date | undefined;
  coveredTo: Date | undefined;
  lagSeconds: number | undefined;
}

export interface CoverageInterval {
  instrumentId: string;
  resolution: string;
  fromAt: Date;
  toAt: Date;
}

export const coverageKey = (instrumentId: string, resolution: string): string =>
  `${instrumentId}:${resolution}`;

export const summarizeCoverage = (
  intervals: readonly CoverageInterval[],
): Map<string, CoverageSummary> => {
  const summaries = new Map<string, CoverageSummary>();
  for (const item of intervals) {
    const key = coverageKey(item.instrumentId, item.resolution);
    const known = summaries.get(key);
    summaries.set(key, {
      intervals: (known?.intervals ?? 0) + 1,
      firstFrom:
        known && known.firstFrom < item.fromAt ? known.firstFrom : item.fromAt,
      lastTo: known && known.lastTo > item.toAt ? known.lastTo : item.toAt,
    });
  }
  return summaries;
};

export const asConfig = (value: unknown): Record<string, string> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, String(item)]),
      )
    : {};

const LAG_STEPS = 3;

export const targetStatus = (
  input: StatusInput,
  now: number,
  cycleMs: number,
): TargetStatus => {
  const { coverage } = input;
  const stepMs = resolutionStepMs(input.resolution);
  const lagMs = coverage
    ? Math.max(0, now - stepMs - coverage.lastTo.getTime())
    : undefined;
  const base = {
    coveredFrom: coverage?.firstFrom,
    coveredTo: coverage?.lastTo,
    lagSeconds: lagMs === undefined ? undefined : Math.round(lagMs / 1000),
  };
  if (!input.enabled || !input.sourceEnabled)
    return { state: 'disabled', ...base };
  if (!coverage || lagMs === undefined) return { state: 'pending', ...base };
  const complete =
    coverage.intervals === 1 &&
    coverage.firstFrom.getTime() <= input.since.getTime();
  if (!complete) return { state: 'backfilling', ...base };
  return {
    state: lagMs > Math.max(LAG_STEPS * stepMs, 2 * cycleMs) ? 'lagging' : 'ok',
    ...base,
  };
};

export interface LiveStatusInput {
  enabled: boolean;
  sourceEnabled: boolean;
  storedFrom: Date | null;
  storedTo: Date | null;
}

export const liveStatus = (
  input: LiveStatusInput,
  now: number,
): TargetStatus => {
  const base = {
    coveredFrom: input.storedFrom ?? undefined,
    coveredTo: input.storedTo ?? undefined,
    lagSeconds: input.storedTo
      ? Math.max(0, Math.round((now - input.storedTo.getTime()) / 1000))
      : undefined,
  };
  if (!input.enabled || !input.sourceEnabled)
    return { state: 'disabled', ...base };
  return { state: input.storedTo ? 'ok' : 'pending', ...base };
};

export interface TargetChanges {
  enabled?: boolean;
  since?: Date;
}

export const targetChanges = (patch: {
  enabled?: boolean | undefined;
  since?: Date | undefined;
}): TargetChanges => ({
  ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
  ...(patch.since === undefined ? {} : { since: patch.since }),
});
