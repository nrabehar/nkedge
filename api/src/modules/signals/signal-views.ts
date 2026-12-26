import { readFundamentalVerdict } from '#/signal-engine';
import type { SignalView, TrackRecord } from './signals.types';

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

export interface RecordTotals {
  closed: number;
  wins: number;
  net: number;
  gains: number;
  losses: number;
}

export const EMPTY_RECORD: TrackRecord = {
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
