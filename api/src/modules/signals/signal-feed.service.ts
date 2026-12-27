import { Injectable } from '@nestjs/common';

import { Prisma } from '$prisma/client';
import { AuthzService } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import {
  EMPTY_RECORD,
  isoOrNull,
  numberOrNull,
  signalInclude,
  signalView,
  trackRecord,
  type RecordTotals,
} from './signal-views';
import type { SignalListQuery } from './signals.schemas';
import type { SignalView, TrackView } from './signals.types';

const INSTRUMENT_VIEW = 'view';

interface TotalsRow {
  trackId: string;
  closed: bigint;
  wins: bigint;
  net: Prisma.Decimal | null;
  gains: Prisma.Decimal | null;
  losses: Prisma.Decimal | null;
}

const totalsOf = (row: TotalsRow): RecordTotals => ({
  closed: Number(row.closed),
  wins: Number(row.wins),
  net: row.net?.toNumber() ?? 0,
  gains: row.gains?.toNumber() ?? 0,
  losses: row.losses?.toNumber() ?? 0,
});

@Injectable()
export class SignalFeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
  ) {}

  async list(
    principal: Principal,
    query: SignalListQuery,
  ): Promise<SignalView[]> {
    const instruments = await this.visibleInstruments(
      principal,
      query.instrument,
    );
    const rows = await this.prisma.signal.findMany({
      where: {
        published: true,
        state: query.state,
        signaledAt: query.before ? { lt: query.before } : undefined,
        track: { instrumentId: { in: instruments } },
      },
      include: signalInclude,
      orderBy: { signaledAt: 'desc' },
      take: query.limit,
    });
    return rows.map(signalView);
  }

  async one(principal: Principal, id: string): Promise<SignalView | undefined> {
    const row = await this.prisma.signal.findFirst({
      where: { id, published: true },
      include: signalInclude,
    });
    if (!row) return undefined;
    const allowed = await this.authz.check(
      principal,
      'instrument',
      row.track.instrumentId,
      INSTRUMENT_VIEW,
    );
    return allowed ? signalView(row) : undefined;
  }

  async tracks(principal: Principal): Promise<TrackView[]> {
    const instruments = await this.visibleInstruments(principal, undefined);
    const rows = await this.prisma.signalTrack.findMany({
      where: { instrumentId: { in: instruments }, status: { not: 'retired' } },
      include: {
        model: { select: { name: true } },
        instrument: { select: { symbol: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    });
    const records = await this.records(rows.map((row) => row.id));
    return rows.map((row) => ({
      id: row.id,
      model: row.model.name,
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
      record: records.get(row.id) ?? EMPTY_RECORD,
    }));
  }

  private async records(
    trackIds: string[],
  ): Promise<Map<string, TrackView['record']>> {
    if (trackIds.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<TotalsRow[]>`
      SELECT s.track_id AS "trackId",
             count(*) AS closed,
             count(*) FILTER (WHERE result_percent > 0) AS wins,
             sum(result_percent) AS net,
             sum(greatest(result_percent, 0)) AS gains,
             -sum(least(result_percent, 0)) AS losses
      FROM signals.signals s
      JOIN signals.tracks t ON t.id = s.track_id
      WHERE s.state = 'closed' AND (s.published OR t.status = 'trial')
        AND s.track_id IN (${Prisma.join(trackIds.map((id) => Prisma.sql`${id}::uuid`))})
      GROUP BY s.track_id`;
    return new Map(
      rows.map((row) => [row.trackId, trackRecord(totalsOf(row))]),
    );
  }

  private async visibleInstruments(
    principal: Principal,
    only: string | undefined,
  ): Promise<string[]> {
    const rows = await this.prisma.signalTrack.findMany({
      where: only ? { instrumentId: only } : {},
      distinct: ['instrumentId'],
      select: { instrumentId: true },
    });
    const ids = rows.map((row) => row.instrumentId);
    if (ids.length === 0) return [];
    const visible = await this.authz.filter(
      principal,
      'instrument',
      ids,
      INSTRUMENT_VIEW,
    );
    return Array.from(visible);
  }
}
