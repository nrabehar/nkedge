import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { ACTIVE_STATES, readFundamentalVerdict } from '#/signal-engine';
import { buildRecord } from './signal-record';
import type { SignalKind } from './signals.schemas';
import type { SignalRecordView } from './signals.types';
import { VisibleInstruments } from './visible-instruments.service';

@Injectable()
export class SignalRecordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visible: VisibleInstruments,
  ) {}

  async record(
    principal: Principal,
    kind: SignalKind,
  ): Promise<SignalRecordView> {
    const track = { instrumentId: { in: await this.visible.ids(principal) } };
    const [rows, open] = await Promise.all([
      this.prisma.signal.findMany({
        where: {
          state: 'closed',
          exitAt: { not: null },
          resultPercent: { not: null },
          track,
        },
        select: {
          exitAt: true,
          resultPercent: true,
          side: true,
          late: true,
          published: true,
          fundamentals: true,
          track: {
            select: {
              resolution: true,
              status: true,
              model: { select: { id: true, name: true } },
              instrument: { select: { id: true, symbol: true } },
            },
          },
        },
      }),
      this.prisma.signal.count({
        where: {
          state: { in: [...ACTIVE_STATES] },
          published: kind === 'published',
          track,
        },
      }),
    ]);
    const closed = rows.flatMap((row) => {
      if (row.exitAt === null || row.resultPercent === null) return [];
      const held = readFundamentalVerdict(row.fundamentals)?.blocked ?? false;
      const advice = row.published || (held && row.track.status !== 'trial');
      if (advice !== (kind === 'published')) return [];
      return [
        {
          exitAt: row.exitAt,
          resultPercent: row.resultPercent.toNumber(),
          side: row.side,
          late: row.late,
          held,
          resolution: row.track.resolution,
          model: row.track.model,
          market: row.track.instrument,
        },
      ];
    });
    return buildRecord(closed, open);
  }
}
