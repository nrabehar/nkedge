import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { releaseGroups, type EventRow } from './economy/calendar-entries';
import { ReleaseReader } from './economy/release-reader.service';
import type { StoredReactions } from './economy/economy.types';
import { InsightStore } from './insight-store.service';
import { currencyPairOf, currencyStrength } from './profile/currency-strength';
import { tradingClock } from './profile/trading-state';
import type {
  Comparison,
  MarketBoard,
  MarketDetail,
  MarketRow,
  NextRelease,
  ScannedLists,
  ScanResult,
  TopRelease,
  ViewSummary,
} from './scanner.types';
import type { ScannerSettings } from './settings/scanner-settings';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { DAY_MS } from './snapshot/price-bar';
import { movementOf } from './snapshot/movement';
import {
  PERIODS,
  type MarketMetrics,
  type Period,
  type StoredSnapshot,
} from './snapshot/snapshot.types';
import type { ScanQuery } from './views/conditions';
import { READY_VIEWS } from './views/ready-views';
import { matchScan } from './views/scan-match';
import { ownerOf, ViewStore } from './views/view-store.service';

const RELEASE_DAYS = 7;
const TOP_RELEASES = 40;
const CLEAR_RATIO = 1.3;

type Pair = StoredSnapshot['pair'];

interface Board {
  rows: MarketRow[];
  pairs: Map<string, Pair>;
  computedAt: Date | null;
  settings: ScannerSettings;
}

const metricsIn = ({
  pair: _pair,
  advice: _advice,
  ...metrics
}: StoredSnapshot): MarketMetrics => metrics;

const nextReleaseFor = (
  pair: Pair,
  releases: readonly EventRow[],
): NextRelease | null => {
  if (!pair) return null;
  const own = releases.filter(
    ({ subject }) => subject === pair.base || subject === pair.quote,
  );
  const lead = releaseGroups(own)[0]?.lead;
  return lead
    ? {
        id: lead.id,
        title: lead.title,
        subject: lead.subject,
        importance: lead.importance,
        scheduledAt: lead.scheduledAt,
      }
    : null;
};

const topReleases = (
  reactions: StoredReactions,
  minCases: number,
): TopRelease[] =>
  Object.entries(reactions.releases)
    .filter(
      ([, stats]) => stats.cases >= minCases && stats.ratio >= CLEAR_RATIO,
    )
    .toSorted(([, a], [, b]) => b.ratio - a.ratio)
    .slice(0, TOP_RELEASES)
    .map(([key, stats]) => ({ ...stats, subject: key.split('|')[0] ?? '' }));

@Injectable()
export class MarketBoardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly settings: ScannerSettingsService,
    private readonly store: InsightStore,
    private readonly releases: ReleaseReader,
    private readonly views: ViewStore,
  ) {}

  async board(principal: Principal, period: Period): Promise<MarketBoard> {
    const { rows, computedAt, settings } = await this.load(principal);
    return {
      computedAt: computedAt?.toISOString() ?? null,
      refreshSeconds: settings.refreshSeconds,
      markets: rows.map(({ metrics, ...row }) => {
        if (!metrics) return { ...row, metrics };
        const { sparks, ...rest } = metrics;
        return { ...row, metrics: { ...rest, spark: sparks[period] } };
      }),
    };
  }

  async scan(principal: Principal, query: ScanQuery): Promise<ScanResult> {
    return this.answer(await this.load(principal), query);
  }

  async viewSummaries(principal: Principal): Promise<ViewSummary[]> {
    const [board, saved] = await Promise.all([
      this.load(principal),
      this.views.list(ownerOf(principal)),
    ]);
    return [
      ...READY_VIEWS.map((view) => ({ ...view, name: null })),
      ...saved,
    ].map((view) => ({
      ...view,
      count: this.answer(board, view.query).matches.length,
    }));
  }

  async hasView(principal: Principal, viewId: string): Promise<boolean> {
    return (
      READY_VIEWS.some((view) => view.id === viewId) ||
      (await this.views.find(ownerOf(principal), viewId)) !== undefined
    );
  }

  async scanLists(principal: Principal): Promise<ScannedLists> {
    const [board, saved] = await Promise.all([
      this.load(principal),
      this.views.list(ownerOf(principal)),
    ]);
    const lists = [
      ...READY_VIEWS.map((view) => ({ ...view, name: null })),
      ...saved,
    ].map(({ id, name, query }) => ({
      id,
      name,
      asks: JSON.stringify([query.match, query.conditions]),
      ...this.answer(board, query),
    }));
    return {
      computedAt: board.computedAt?.getTime() ?? null,
      markets: new Map(board.rows.map((row) => [row.id, row.name])),
      lists: new Map(lists.map((list) => [list.id, list])),
    };
  }

  async detail(principal: Principal, id: string): Promise<MarketDetail> {
    const board = await this.load(principal);
    const market = board.rows.find((row) => row.id === id);
    if (!market) throw notFound('market_not_collected');
    const [profiles, reactions, links] = await Promise.all([
      this.store.profiles([id]),
      this.store.reactions([id]),
      this.store.links(),
    ]);
    const byId = new Map(board.rows.map((row) => [row.id, row]));
    const stored = reactions.get(id)?.values;
    return {
      market,
      pair: board.pairs.get(id) ?? null,
      profile: profiles.get(id)?.values ?? null,
      links: (links?.values.pairs ?? [])
        .flatMap(({ a, b, value, days }) => {
          const other = byId.get(a === id ? b : b === id ? a : '');
          return other
            ? [
                {
                  id: other.id,
                  symbol: other.symbol,
                  name: other.name,
                  type: other.type,
                  value,
                  days,
                },
              ]
            : [];
        })
        .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value)),
      linkDays: board.settings.correlationDays,
      topReleases:
        market.news && stored
          ? topReleases(stored, board.settings.reactionMinCases)
          : null,
      reactionMinutes: stored?.minutes ?? board.settings.reactionMinutes,
    };
  }

  async compare(principal: Principal): Promise<Comparison> {
    const [{ rows, settings }, links] = await Promise.all([
      this.load(principal),
      this.store.links(),
    ]);
    const visible = new Set(rows.map((row) => row.id));
    const linked = links?.values.markets.filter((id) => visible.has(id)) ?? [];
    const strengthFor = (period: Period) =>
      currencyStrength(
        rows.flatMap((row) => {
          const pair = currencyPairOf(row.symbol, row.type);
          const change = row.metrics?.changes[period];
          return pair && change !== null && change !== undefined
            ? [{ ...pair, change }]
            : [];
        }),
        settings.minStrengthCurrencies,
      );
    const currencies = new Set(
      rows.flatMap((row) => {
        const pair = currencyPairOf(row.symbol, row.type);
        return pair ? [pair.base, pair.quote] : [];
      }),
    );
    const periods = Object.fromEntries(
      PERIODS.map((period) => [period, strengthFor(period)]),
    ) as Comparison['strength']['periods'];
    return {
      markets: rows
        .filter((row) => linked.includes(row.id))
        .map(({ id, symbol, name, type }) => ({ id, symbol, name, type })),
      pairs: (links?.values.pairs ?? []).filter(
        ({ a, b }) => visible.has(a) && visible.has(b),
      ),
      linkDays: settings.correlationDays,
      strength: {
        periods,
        currencies: currencies.size,
        needed: settings.minStrengthCurrencies,
      },
    };
  }

  private answer({ rows, settings }: Board, query: ScanQuery): ScanResult {
    const now = Date.now();
    const answers = rows.map((row) => ({
      id: row.id,
      answer: matchScan(row, query, settings, now),
    }));
    const having = (wanted: string) =>
      answers.filter((item) => item.answer === wanted).map((item) => item.id);
    return { matches: having('yes'), unknown: having('unknown') };
  }

  private async load(principal: Principal): Promise<Board> {
    const instruments = await this.prisma.instrument.findMany({
      where: {
        source: { enabled: true },
        targets: { some: { enabled: true } },
      },
      select: { id: true, symbol: true, name: true, type: true },
      orderBy: { symbol: 'asc' },
    });
    const ids = instruments.map((instrument) => instrument.id);
    const [visible, seesEconomy, settings, snapshots, profiles] =
      await Promise.all([
        this.authz.filter(principal, 'instrument', ids, 'view'),
        this.authz.check(
          principal,
          'platform',
          PLATFORM_ID,
          'use_fundamentals',
        ),
        this.settings.current(),
        this.store.snapshots(ids),
        this.store.profiles(ids),
      ]);
    const now = Date.now();
    const subjects = new Set(
      [...snapshots.values()].flatMap(({ values }) =>
        values.pair ? [values.pair.base, values.pair.quote] : [],
      ),
    );
    const upcoming = seesEconomy
      ? await this.releases.between({
          from: new Date(now),
          to: new Date(now + RELEASE_DAYS * DAY_MS),
          subjects: [...subjects],
          minImportance: settings.releaseImportance,
        })
      : [];
    const rows = instruments
      .filter((instrument) => visible.has(instrument.id))
      .map((instrument): MarketRow => {
        const stored = snapshots.get(instrument.id)?.values;
        return {
          ...instrument,
          clock: tradingClock(
            now,
            stored?.asOf ?? 0,
            profiles.get(instrument.id)?.values.openHours ?? [],
            settings.lateMinutes,
          ),
          metrics: stored ? metricsIn(stored) : null,
          movement: movementOf(stored?.volatility ?? null, settings),
          advice: stored?.advice
            ? {
                ...stored.advice,
                economy: seesEconomy ? stored.advice.economy : null,
              }
            : null,
          news: seesEconomy
            ? { next: nextReleaseFor(stored?.pair ?? null, upcoming) }
            : null,
        };
      });
    const times = [...snapshots.values()].map((item) =>
      item.computedAt.getTime(),
    );
    return {
      rows,
      pairs: new Map(
        [...snapshots].map(([id, { values }]) => [id, values.pair]),
      ),
      computedAt: times.length > 0 ? new Date(Math.max(...times)) : null,
      settings,
    };
  }
}
