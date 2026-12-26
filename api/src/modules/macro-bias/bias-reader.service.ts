import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Driver } from './bias-dataset';
import type { BiasSettings, Factor, FactorWeights } from './bias-settings';
import { BiasSettingsService } from './bias-settings.service';
import { BiasStore, type StoredSnapshot } from './bias-store.service';
import { blackoutFor, blackoutWindow, type Blackout } from './blackout';
import { gatedWeights, pairBias } from './pair-bias';
import { subjectScore } from './subject-factors';
import { pairOf, type SubjectPair } from './subject-pairs';

interface SubjectBias {
  subject: string;
  score: number;
  factors: Partial<Record<Factor, number>>;
  drivers: Driver[];
}

export interface BiasBoard {
  computedAt: string | null;
  weights: FactorWeights;
  subjects: SubjectBias[];
}

export interface InstrumentBias {
  symbol: string;
  pair: SubjectPair;
  computedAt: string | null;
  score: number;
  contributions: Partial<Record<Factor, number>>;
  drivers: Driver[];
  blackout: Blackout | null;
}

const EMPTY = {};

@Injectable()
export class BiasReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: BiasSettingsService,
    private readonly store: BiasStore,
  ) {}

  async board(): Promise<BiasBoard> {
    const settings = await this.settings.current();
    const [weights, latest] = await Promise.all([
      this.weights(settings),
      this.store.latest(),
    ]);
    return {
      computedAt: latest[0]?.computedAt.toISOString() ?? null,
      weights,
      subjects: latest.map((row) => ({
        subject: row.subject,
        score: subjectScore(row.factors, weights),
        factors: row.factors,
        drivers: row.drivers,
      })),
    };
  }

  async instrument(
    symbol: string,
    now = new Date(),
  ): Promise<InstrumentBias | undefined> {
    const settings = await this.settings.current();
    const pair = pairOf(symbol, settings.aliases);
    if (!pair) return undefined;
    const [weights, latest, blackout] = await Promise.all([
      this.weights(settings),
      this.store.latest(),
      this.blackout(pair, now, settings),
    ]);
    const bySubject = new Map(latest.map((row) => [row.subject, row] as const));
    const base: StoredSnapshot | undefined = bySubject.get(pair.base);
    const quote: StoredSnapshot | undefined = bySubject.get(pair.quote);
    const bias = pairBias(
      base?.factors ?? EMPTY,
      quote?.factors ?? EMPTY,
      weights,
    );
    return {
      symbol,
      pair,
      computedAt: latest[0]?.computedAt.toISOString() ?? null,
      score: bias.score,
      contributions: bias.contributions,
      drivers: [...(base?.drivers ?? []), ...(quote?.drivers ?? [])]
        .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, 6),
      blackout: blackout ?? null,
    };
  }

  async instrumentById(id: string): Promise<InstrumentBias | undefined> {
    const instrument = await this.prisma.instrument.findUnique({
      where: { id },
      select: { symbol: true },
    });
    return instrument ? this.instrument(instrument.symbol) : undefined;
  }

  private async weights(settings: BiasSettings): Promise<FactorWeights> {
    const passed = await this.store.passedFactors(
      settings.validation.gateHorizonMinutes,
    );
    return gatedWeights(settings.weights, passed, settings.validation.enforce);
  }

  private async blackout(
    pair: SubjectPair,
    now: Date,
    settings: BiasSettings,
  ): Promise<Blackout | undefined> {
    const { from, to } = blackoutWindow(now, settings.blackout);
    const releases = await this.prisma.macroEvent.findMany({
      where: {
        subject: { in: [pair.base, pair.quote] },
        importance: { gte: settings.blackout.minImportance },
        scheduledAt: { gte: from, lte: to },
        source: { enabled: true },
      },
      select: {
        subject: true,
        title: true,
        importance: true,
        scheduledAt: true,
      },
    });
    return blackoutFor(pair, releases, now, settings.blackout);
  }
}
