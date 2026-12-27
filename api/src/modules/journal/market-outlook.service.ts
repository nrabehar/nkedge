import { Injectable } from '@nestjs/common';

import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { BiasReader, type InstrumentBias } from '#/macro-bias';
import { symbolCurrency } from './currencies';
import type { JournalSettings } from './journal-settings';
import type { EconomyPush, ReleaseView } from './journal.types';
import { direction, type TradeSide } from './trade-math';

const HOUR_MS = 3_600_000;
const SHOWN_RELEASES = 4;
const SHOWN_DRIVERS = 2;

export interface Outlook {
  bias: InstrumentBias | undefined;
  releases: ReleaseView[];
}

export const pushOf = (
  bias: InstrumentBias | undefined,
  side: TradeSide,
  threshold: number,
): EconomyPush | null => {
  if (!bias) return null;
  const push = bias.score * direction(side);
  return {
    effect: Math.abs(push) < threshold ? 'none' : push > 0 ? 'for' : 'against',
    score: Math.round(push * 1000) / 1000,
    proven: bias.score !== 0,
    drivers: bias.drivers.slice(0, SHOWN_DRIVERS).map(({ title }) => title),
  };
};

export const distinctReleases = (
  releases: readonly ReleaseView[],
): ReleaseView[] => {
  const seen = new Map<string, ReleaseView>();
  for (const release of releases) {
    const key = `${release.subject}|${release.scheduledAt}`;
    const known = seen.get(key);
    if (!known || release.importance > known.importance) seen.set(key, release);
  }
  return [...seen.values()].slice(0, SHOWN_RELEASES);
};

@Injectable()
export class MarketOutlook {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly bias: BiasReader,
  ) {}

  allowed(principal: Principal): Promise<boolean> {
    return this.authz.check(
      principal,
      'platform',
      PLATFORM_ID,
      'use_fundamentals',
    );
  }

  async quoteCurrency(symbol: string): Promise<string | null> {
    const pair = (await this.bias.instrument(symbol))?.pair;
    if (pair && /^[A-Z]{3}$/.test(pair.quote)) return pair.quote;
    return symbolCurrency(symbol) ?? null;
  }

  async forSymbols(
    symbols: readonly string[],
    settings: JournalSettings,
  ): Promise<Map<string, Outlook>> {
    const distinct = [...new Set(symbols)];
    const outlooks = await Promise.all(
      distinct.map(async (symbol) => {
        const bias = await this.bias.instrument(symbol);
        return [
          symbol,
          { bias, releases: await this.releases(bias, settings) },
        ] as const;
      }),
    );
    return new Map(outlooks);
  }

  private async releases(
    bias: InstrumentBias | undefined,
    settings: JournalSettings,
  ): Promise<ReleaseView[]> {
    if (!bias) return [];
    const now = Date.now();
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        subject: { in: [bias.pair.base, bias.pair.quote] },
        importance: { gte: settings.newsImportance },
        scheduledAt: {
          gt: new Date(now),
          lte: new Date(now + settings.newsHours * HOUR_MS),
        },
        source: { enabled: true },
      },
      select: {
        title: true,
        subject: true,
        importance: true,
        scheduledAt: true,
      },
      orderBy: [{ scheduledAt: 'asc' }, { importance: 'desc' }],
      take: 50,
    });
    return distinctReleases(
      rows.map((row) => ({
        ...row,
        scheduledAt: row.scheduledAt.toISOString(),
      })),
    );
  }
}
