import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { stepMs } from '#/market-data';
import { InsightStore } from '../insight-store.service';
import { ScannerSettingsService } from '../settings/scanner-settings.service';
import { PriceReader } from '../snapshot/price-reader.service';
import { releaseGroups, releaseView, type EventRow } from './calendar-entries';
import { withoutRepeats } from './news-items';
import type { CalendarQuery, NewsQuery } from './economy.schemas';
import type {
  CalendarEntry,
  NewsView,
  PastRelease,
  ReleaseDetail,
  ReleaseMove,
  StoredReactions,
} from './economy.types';
import { REACTION_RESOLUTION } from './reaction-builder.service';
import { ReactionMeter } from './reaction-math';
import { ReleaseReader } from './release-reader.service';
import { releaseKey } from './release-title';

const HISTORY = 24;
const SHOWN_MOVES = 8;
const MINUTE_MS = 60_000;

interface ConcernedMarket {
  id: string;
  symbol: string;
  name: string;
  type: string;
  subjects: string[];
  reactions: StoredReactions | undefined;
}

const pastOf = (row: EventRow): PastRelease => ({
  at: row.scheduledAt.getTime(),
  actual: row.firstActual ?? row.actual,
  expected: row.consensus ?? row.forecast,
});

@Injectable()
export class EconomyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly settings: ScannerSettingsService,
    private readonly store: InsightStore,
    private readonly releases: ReleaseReader,
    private readonly prices: PriceReader,
  ) {}

  async calendar(
    principal: Principal,
    query: CalendarQuery,
  ): Promise<CalendarEntry[]> {
    const [markets, settings] = await Promise.all([
      this.markets(principal),
      this.settings.current(),
    ]);
    const subjects = query.subjects ?? [
      ...new Set(markets.flatMap((market) => market.subjects)),
    ];
    const rows = await this.releases.between({ ...query, subjects });
    return releaseGroups(rows).map(({ lead, others }) => {
      const concerned = markets.filter((market) =>
        market.subjects.includes(lead.subject),
      );
      const key = releaseKey(lead.subject, lead.title);
      const strongest = concerned
        .flatMap(({ symbol, reactions }) => {
          const stats = reactions?.releases[key];
          return stats && stats.cases >= settings.reactionMinCases
            ? [{ symbol, ratio: stats.ratio, cases: stats.cases }]
            : [];
        })
        .toSorted((a, b) => b.ratio - a.ratio)[0];
      return {
        ...lead,
        others,
        markets: concerned.map(({ id, symbol }) => ({ id, symbol })),
        strongest: strongest ?? null,
      };
    });
  }

  async release(principal: Principal, id: string): Promise<ReleaseDetail> {
    const row = await this.releases.one(id);
    if (!row) throw notFound('release_not_found');
    const [markets, settings, past, together] = await Promise.all([
      this.markets(principal),
      this.settings.current(),
      this.releases.past(row, HISTORY),
      this.releases.between({
        from: row.scheduledAt,
        to: new Date(row.scheduledAt.getTime() + 1),
        subjects: [row.subject],
        minImportance: 1,
      }),
    ]);
    const key = releaseKey(row.subject, row.title);
    const recent = past.slice(0, SHOWN_MOVES).map(pastOf);
    const concerned = markets.filter((market) =>
      market.subjects.includes(row.subject),
    );
    const effects = await Promise.all(
      concerned.map(async ({ id: instrumentId, reactions, ...market }) => ({
        instrumentId,
        symbol: market.symbol,
        name: market.name,
        type: market.type,
        stats: reactions?.releases[key] ?? null,
        last: await this.moves(
          instrumentId,
          recent,
          reactions?.minutes ?? settings.reactionMinutes,
        ),
      })),
    );
    return {
      release: releaseView(row),
      others: together.filter((other) => other.id !== row.id).map(releaseView),
      minutes:
        concerned.find((market) => market.reactions)?.reactions?.minutes ??
        settings.reactionMinutes,
      minCases: settings.reactionMinCases,
      effects: effects.toSorted(
        (a, b) => (b.stats?.ratio ?? 0) - (a.stats?.ratio ?? 0),
      ),
      history: past.map(releaseView),
    };
  }

  async news(query: NewsQuery): Promise<NewsView[]> {
    const rows = await this.prisma.macroDocument.findMany({
      where: {
        ...(query.subjects ? { subject: { in: query.subjects } } : {}),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.before ? { publishedAt: { lt: query.before } } : {}),
        source: { enabled: true },
      },
      select: {
        id: true,
        subject: true,
        title: true,
        url: true,
        kind: true,
        publishedAt: true,
        source: { select: { name: true } },
        tones: { select: { method: true, score: true } },
      },
      orderBy: { publishedAt: 'desc' },
      take: query.limit * 2,
    });
    return withoutRepeats(rows)
      .slice(0, query.limit)
      .map(({ tones, source, publishedAt, ...row }) => ({
        ...row,
        publishedAt: publishedAt.toISOString(),
        source: source.name,
        tone: tones.find((tone) => tone.method === 'ai') ?? tones[0] ?? null,
      }));
  }

  private async moves(
    instrumentId: string,
    releases: readonly PastRelease[],
    minutes: number,
  ): Promise<ReleaseMove[]> {
    const step = stepMs(REACTION_RESOLUTION);
    const count = Math.max(1, Math.round((minutes * MINUTE_MS) / step));
    const times = releases.flatMap(({ at }) => {
      const start = Math.floor(at / step) * step;
      return Array.from(
        { length: count },
        (_, index) => new Date(start + index * step),
      );
    });
    if (times.length === 0) return [];
    const bars = await this.prices.at(instrumentId, REACTION_RESOLUTION, times);
    const meter = new ReactionMeter(bars, step, minutes);
    return releases.flatMap((release) => {
      const move = meter.moveAfter(release);
      return move ? [move] : [];
    });
  }

  private async markets(principal: Principal): Promise<ConcernedMarket[]> {
    const instruments = await this.prisma.instrument.findMany({
      where: {
        source: { enabled: true },
        targets: { some: { enabled: true } },
      },
      select: { id: true, symbol: true, name: true, type: true },
      orderBy: { symbol: 'asc' },
    });
    const ids = instruments.map((instrument) => instrument.id);
    const [visible, snapshots, reactions] = await Promise.all([
      this.authz.filter(principal, 'instrument', ids, 'view'),
      this.store.snapshots(ids),
      this.store.reactions(ids),
    ]);
    return instruments.flatMap((instrument) => {
      const pair = snapshots.get(instrument.id)?.values.pair;
      return pair && visible.has(instrument.id)
        ? [
            {
              ...instrument,
              subjects: [pair.base, pair.quote],
              reactions: reactions.get(instrument.id)?.values,
            },
          ]
        : [];
    });
  }
}
