import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { Prisma } from '$prisma/client';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { SignalSettingsService } from '#/signal-engine';
import {
  signalInclude,
  signalView,
  trackInclude,
  trackRecord,
  trackView,
  withoutCurve,
  type RecordTotals,
} from './signal-views';
import type { SignalListQuery } from './signals.schemas';
import type { SignalView, TrackView } from './signals.types';
import { VisibleInstruments } from './visible-instruments.service';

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
    private readonly visible: VisibleInstruments,
    private readonly settings: SignalSettingsService,
  ) {}

  async list(
    principal: Principal,
    query: SignalListQuery,
  ): Promise<SignalView[]> {
    const instruments = await this.visible.ids(principal, query.instrument);
    const rows = await this.prisma.signal.findMany({
      where: {
        published: query.kind === 'published',
        state: query.kind === 'practice' ? 'closed' : query.state,
        signaledAt: query.before ? { lt: query.before } : undefined,
        track: { instrumentId: { in: instruments }, modelId: query.model },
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
    const allowed = await this.visible.allows(
      principal,
      row.track.instrumentId,
    );
    return allowed ? signalView(row) : undefined;
  }

  async tracks(principal: Principal): Promise<TrackView[]> {
    const instruments = await this.visible.ids(principal);
    const rows = await this.prisma.signalTrack.findMany({
      where: { instrumentId: { in: instruments }, status: { not: 'retired' } },
      include: trackInclude,
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    });
    const [records, { liveWindow }] = await Promise.all([
      this.records(rows.map((row) => row.id)),
      this.settings.current(),
    ]);
    return rows.map((row) =>
      trackView(
        { ...row, qualification: withoutCurve(row.qualification) },
        liveWindow,
        records.get(row.id),
      ),
    );
  }

  async track(principal: Principal, id: string): Promise<TrackView> {
    const row = await this.prisma.signalTrack.findUnique({
      where: { id },
      include: trackInclude,
    });
    if (!row || !(await this.visible.allows(principal, row.instrumentId))) {
      throw notFound('track_not_found');
    }
    const [records, { liveWindow }] = await Promise.all([
      this.records([id]),
      this.settings.current(),
    ]);
    return trackView(row, liveWindow, records.get(id));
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
      WHERE s.state = 'closed'
        AND (s.published OR (t.status = 'trial'
          AND s.entry_at >= t.qualified_at
          AND coalesce(s.fundamentals->>'blocked', 'false') <> 'true'))
        AND s.track_id IN (${Prisma.join(trackIds.map((id) => Prisma.sql`${id}::uuid`))})
      GROUP BY s.track_id`;
    return new Map(
      rows.map((row) => [row.trackId, trackRecord(totalsOf(row))]),
    );
  }
}
