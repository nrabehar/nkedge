import { timingSafeEqual } from 'node:crypto';

import {
  RESOLUTION_SECONDS,
  type InstrumentInfo,
  type ProviderType,
  type Resolution,
} from '#/market-data/market-data.types';

const SECRET_REFERENCE = /^\{\{secret:[A-Za-z0-9_.-]{1,60}\}\}$/;

const SECRET_FIELDS: Record<ProviderType, readonly string[]> = {
  capital: ['apiKey', 'identifier', 'password'],
  oanda: ['token'],
};

export const tokenMatches = (
  provided: string | undefined,
  expected: string | undefined,
): boolean => {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const bearerToken = (header: string | undefined): string | undefined => {
  const match = /^Bearer (.+)$/.exec(header ?? '');
  return match?.[1];
};

export const plainSecretFields = (
  provider: ProviderType,
  config: Readonly<Record<string, unknown>>,
): string[] =>
  SECRET_FIELDS[provider].filter((field) => {
    const value = config[field];
    return (
      value !== undefined &&
      (typeof value !== 'string' || !SECRET_REFERENCE.test(value))
    );
  });

export const missingSecretFields = (
  provider: ProviderType,
  config: Readonly<Record<string, unknown>>,
): string[] =>
  SECRET_FIELDS[provider].filter((field) => config[field] === undefined);

export const secretNames = (value: unknown): string[] => {
  const names = new Set<string>();
  const visit = (item: unknown): void => {
    if (typeof item === 'string') {
      for (const match of item.matchAll(
        /\{\{secret:([A-Za-z0-9_.-]{1,60})\}\}/g,
      )) {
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

const LAG_STEPS = 3;

export const targetStatus = (
  input: StatusInput,
  now: number,
  cycleMs: number,
): TargetStatus => {
  const { coverage } = input;
  const stepMs = RESOLUTION_SECONDS[input.resolution] * 1000;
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
