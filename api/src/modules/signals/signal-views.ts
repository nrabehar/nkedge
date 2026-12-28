import { z } from 'zod';

import { readFundamentalVerdict } from '#/signal-engine';
import type {
  SignalView,
  TrackRecord,
  TrackTest,
  TrackView,
} from './signals.types';

interface DecimalLike {
  toNumber(): number;
}

export interface SignalRow {
  id: string;
  trackId: string;
  side: string;
  label: string;
  state: string;
  late: boolean;
  signaledAt: Date;
  orderPrice: DecimalLike | null;
  entryAt: Date | null;
  entryPrice: DecimalLike | null;
  stop: DecimalLike | null;
  target: DecimalLike | null;
  exitAt: Date | null;
  exitPrice: DecimalLike | null;
  exitReason: string | null;
  resultPercent: DecimalLike | null;
  fundamentals: unknown;
  revisedAt: Date | null;
  track: {
    resolution: string;
    instrumentId: string;
    model: { name: string };
    instrument: { symbol: string };
  };
}

export const signalInclude = {
  track: {
    select: {
      resolution: true,
      instrumentId: true,
      model: { select: { name: true } },
      instrument: { select: { symbol: true } },
    },
  },
} as const;

export const numberOrNull = (value: DecimalLike | null): number | null =>
  value === null ? null : value.toNumber();

export const isoOrNull = (value: Date | null): string | null =>
  value === null ? null : value.toISOString();

export const signalView = (row: SignalRow): SignalView => ({
  id: row.id,
  trackId: row.trackId,
  model: row.track.model.name,
  instrumentId: row.track.instrumentId,
  symbol: row.track.instrument.symbol,
  resolution: row.track.resolution,
  side: row.side,
  label: row.label,
  state: row.state,
  late: row.late,
  signaledAt: row.signaledAt.toISOString(),
  orderPrice: numberOrNull(row.orderPrice),
  entryAt: isoOrNull(row.entryAt),
  entryPrice: numberOrNull(row.entryPrice),
  stop: numberOrNull(row.stop),
  target: numberOrNull(row.target),
  exitAt: isoOrNull(row.exitAt),
  exitPrice: numberOrNull(row.exitPrice),
  exitReason: row.exitReason,
  resultPercent: numberOrNull(row.resultPercent),
  fundamentals: readFundamentalVerdict(row.fundamentals),
  revisedAt: isoOrNull(row.revisedAt),
});

const testSchema = z.object({
  trades: z.number(),
  wins: z.number().nullable().default(null),
  profitFactor: z.number().nullable().default(null),
  typicalHoldMinutes: z.number().nullable().default(null),
  longHoldMinutes: z.number().nullable().default(null),
  certainty: z.number().nullable().default(null),
  requiredCertainty: z.number().nullable().default(null),
});

export const trackTest = (
  status: string,
  qualification: unknown,
): TrackTest | null => {
  const parsed = testSchema.safeParse(qualification);
  return parsed.success ? { status, ...parsed.data } : null;
};

export const withoutCurve = (qualification: unknown): unknown => {
  if (typeof qualification !== 'object' || qualification === null) return null;
  return { ...qualification, curve: undefined };
};

export interface RecordTotals {
  closed: number;
  wins: number;
  net: number;
  gains: number;
  losses: number;
}

const EMPTY_RECORD: TrackRecord = {
  closed: 0,
  wins: 0,
  netPercent: 0,
  profitFactor: 0,
};

export const trackRecord = (totals: RecordTotals): TrackRecord => ({
  closed: totals.closed,
  wins: totals.wins,
  netPercent: totals.net,
  profitFactor:
    totals.losses === 0
      ? totals.gains > 0
        ? null
        : 0
      : totals.gains / totals.losses,
});

export const trackInclude = {
  model: { select: { name: true, entry: { select: { slug: true } } } },
  instrument: { select: { symbol: true } },
} as const;

interface TrackRow {
  id: string;
  modelId: string;
  instrumentId: string;
  resolution: string;
  status: string;
  reason: string | null;
  costPercent: DecimalLike | null;
  qualification: unknown;
  qualifiedAt: Date | null;
  checkedAt: Date | null;
  model: { name: string; entry: { slug: string } };
  instrument: { symbol: string };
}

export const trialReview = (
  status: string,
  closed: number,
  needed: number,
): TrackView['review'] =>
  status === 'trial' ? { done: closed % needed, needed } : null;

export const trackView = (
  row: TrackRow,
  reviewWindow: number,
  record: TrackRecord = EMPTY_RECORD,
): TrackView => ({
  id: row.id,
  model: row.model.name,
  strategy: row.model.entry.slug,
  modelId: row.modelId,
  instrumentId: row.instrumentId,
  symbol: row.instrument.symbol,
  resolution: row.resolution,
  status: row.status,
  reason: row.reason,
  costPercent: numberOrNull(row.costPercent),
  qualification: row.qualification,
  qualifiedAt: isoOrNull(row.qualifiedAt),
  checkedAt: isoOrNull(row.checkedAt),
  record,
  review: trialReview(row.status, record.closed, reviewWindow),
});
