import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { BiasReader } from '#/macro-bias';
import { stepMs } from '#/market-data';
import { ACTIVE_STATES } from '#/signal-engine';
import { signalPath, type SignalPath } from './signal-path';
import {
  isoOrNull,
  numberOrNull,
  signalInclude,
  signalView,
  trackTest,
} from './signal-views';
import type { SignalDetailView, SignalRelease } from './signals.types';
import { VisibleInstruments } from './visible-instruments.service';

const MAX_PATH_BARS = 5000;
const MAX_RELEASES = 12;
const MIN_IMPORTANCE = 2;
const HOUR_MS = 3_600_000;

interface Life {
  instrumentId: string;
  resolution: string;
  side: string;
  signaledAt: Date;
  entryAt: Date | null;
  entryPrice: number | null;
  exitAt: Date | null;
}

@Injectable()
export class SignalDetailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visible: VisibleInstruments,
    private readonly bias: BiasReader,
  ) {}

  async detail(principal: Principal, id: string): Promise<SignalDetailView> {
    const row = await this.prisma.signal.findUnique({
      where: { id },
      include: {
        track: {
          select: {
            ...signalInclude.track.select,
            status: true,
            qualification: true,
            model: {
              select: {
                name: true,
                entry: { select: { name: true, slug: true } },
              },
            },
          },
        },
      },
    });
    const active = ACTIVE_STATES.some((state) => state === row?.state);
    if (!row || (!row.published && active)) throw notFound('signal_not_found');
    if (!(await this.visible.allows(principal, row.track.instrumentId))) {
      throw notFound('signal_not_found');
    }
    const life: Life = {
      instrumentId: row.track.instrumentId,
      resolution: row.track.resolution,
      side: row.side,
      signaledAt: row.signaledAt,
      entryAt: row.entryAt,
      entryPrice: numberOrNull(row.entryPrice),
      exitAt: row.exitAt,
    };
    const [path, releases] = await Promise.all([
      this.path(life),
      this.releases(life),
    ]);
    return {
      signal: signalView(row),
      published: row.published,
      strategy: row.track.model.entry,
      test: trackTest(row.track.status, row.track.qualification),
      path,
      releases,
    };
  }

  private async path(life: Life): Promise<SignalPath | null> {
    if (!life.entryAt || life.entryPrice === null) return null;
    const step = stepMs(life.resolution);
    const rows = await this.prisma.candle.findMany({
      where: {
        instrumentId: life.instrumentId,
        resolution: life.resolution,
        time: {
          gte: life.entryAt,
          ...(life.exitAt
            ? { lte: new Date(life.exitAt.getTime() - step) }
            : {}),
        },
      },
      orderBy: { time: 'asc' },
      take: MAX_PATH_BARS,
    });
    return signalPath(
      life.side,
      life.entryPrice,
      rows.map((bar) => ({
        time: bar.time.getTime(),
        high: (bar.bidHigh.toNumber() + bar.askHigh.toNumber()) / 2,
        low: (bar.bidLow.toNumber() + bar.askLow.toNumber()) / 2,
        close: (bar.bidClose.toNumber() + bar.askClose.toNumber()) / 2,
      })),
    );
  }

  private async releases(life: Life): Promise<SignalRelease[]> {
    const found = await this.bias.instrumentById(life.instrumentId);
    if (!found) return [];
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        subject: { in: [found.pair.base, found.pair.quote] },
        importance: { gte: MIN_IMPORTANCE },
        scheduledAt: {
          gte: new Date(life.signaledAt.getTime() - HOUR_MS),
          lte: life.exitAt ?? new Date(Date.now() + 24 * HOUR_MS),
        },
        source: { enabled: true },
      },
      orderBy: [{ importance: 'desc' }, { scheduledAt: 'asc' }],
      take: MAX_RELEASES,
    });
    return rows
      .toSorted((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
      .map((event) => ({
        id: event.id,
        title: event.title,
        subject: event.subject,
        importance: event.importance,
        scheduledAt: isoOrNull(event.scheduledAt) ?? '',
        actual: event.actual,
        forecast: event.forecast ?? event.consensus,
        previous: event.previous,
        unit: event.unit,
      }));
  }
}
