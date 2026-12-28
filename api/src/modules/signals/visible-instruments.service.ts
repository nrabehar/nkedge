import { Injectable } from '@nestjs/common';

import { AuthzService } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';

const INSTRUMENT_VIEW = 'view';

@Injectable()
export class VisibleInstruments {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
  ) {}

  async ids(principal: Principal, only?: string): Promise<string[]> {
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

  allows(principal: Principal, instrumentId: string): Promise<boolean> {
    return this.authz.check(
      principal,
      'instrument',
      instrumentId,
      INSTRUMENT_VIEW,
    );
  }
}
