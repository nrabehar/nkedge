import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import {
  BiasReader,
  FACTORS,
  PairFactors,
  type InstrumentBias,
  type PairFactorValues,
} from '#/macro-bias';
import { stepMs } from '#/market-data';
import type {
  AnalysisView,
  EconomyView,
  EdgeView,
  FrameView,
} from './analysis.types';
import { orderedFrames, type AnalysisSettings } from './analysis-settings';
import { AnalysisSettingsService } from './analysis-settings.service';
import { BarReader } from './bar-reader.service';
import { ruleScore } from './edge-rule';
import type { EdgeStats } from './edge-search';
import { EdgeSearchService, type StoredEdge } from './edge-search.service';
import { readFrame, type FrameReading } from './frame-reading';
import { clamp, type Bar } from './indicators';
import { combineScores, type Proof } from './proof';
import { ProofService } from './proof.service';
import { levelsOf, nearestLevels } from './swings';
import { decide, type Decision } from './verdict';

const LIVE_BARS = 600;
const LEVEL_TOLERANCE = 0.5;
const RULE_AT_THRESHOLD = 0.5;
const RULE_STRONG = 0.8;

interface LiveFrame {
  reading: FrameReading;
  view: FrameView;
  weight: number;
  atr: number;
  close: number;
  bars: Bar[];
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

const proofOf = (
  stats: EdgeStats,
  horizonMinutes: number,
  passed: boolean,
): Proof => ({ ...stats, horizonMinutes, passed });

const edgeView = (edge: StoredEdge | undefined): EdgeView | null => {
  if (!edge) return null;
  const { status, trials, best, stepMinutes } = edge.result;
  const minutes = best ? best.rule.horizonBars * stepMinutes : null;
  return {
    status,
    computedAt: edge.computedAt.toISOString(),
    trials,
    rule: best && { style: best.rule.style, economy: best.rule.economy },
    horizonMinutes: minutes,
    search:
      best && minutes !== null
        ? proofOf(best.search, minutes, status !== 'none')
        : null,
    unseen:
      best?.unseen && minutes !== null
        ? proofOf(best.unseen, minutes, status === 'found')
        : null,
  };
};

const economyView = (
  factors: PairFactorValues | undefined,
  bias: InstrumentBias | undefined,
  decision: Decision,
): EconomyView | null =>
  bias && decision.economy
    ? {
        alignment: decision.economy.alignment,
        score: round(bias.score),
        proven: bias.score !== 0,
        factors: FACTORS.flatMap((factor) => {
          const value = factors?.[factor];
          return value === undefined ? [] : [{ factor, value: round(value) }];
        }),
        drivers: bias.drivers
          .slice(0, 3)
          .map(({ title, factor, value }) => ({ title, factor, value })),
      }
    : null;

@Injectable()
export class MarketAnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly settings: AnalysisSettingsService,
    private readonly bars: BarReader,
    private readonly proofs: ProofService,
    private readonly bias: BiasReader,
    private readonly pairFactors: PairFactors,
    private readonly edges: EdgeSearchService,
  ) {}

  async analyse(
    instrumentId: string,
    principal: Principal,
  ): Promise<AnalysisView | null> {
    return this.read(
      instrumentId,
      await this.authz.check(
        principal,
        'platform',
        PLATFORM_ID,
        'use_fundamentals',
      ),
    );
  }

  async read(
    instrumentId: string,
    seesEconomy: boolean,
  ): Promise<AnalysisView | null> {
    const instrument = await this.prisma.instrument.findUnique({
      where: { id: instrumentId },
      select: { symbol: true },
    });
    if (!instrument) throw notFound('instrument_not_found');
    const settings = await this.settings.current();
    const now = Date.now();
    const [frames, bias, factors, edge] = await Promise.all([
      this.frames(instrumentId, settings, now),
      this.bias.instrument(instrument.symbol),
      this.pairFactors.latest(instrument.symbol),
      this.edges.find(instrumentId, settings),
    ]);
    const live = frames.filter((frame) => frame !== undefined);
    const [base] = live;
    if (!base) return null;
    const complete = live.length === settings.frames.length;
    const view = edgeView(edge);
    const rule =
      complete && edge?.current && edge.result.status === 'found'
        ? edge.result.best?.rule
        : undefined;
    const reading = rule
      ? ruleScore(
          rule,
          live.map((frame) => frame.reading),
          factors ?? {},
        )
      : 0;
    const score = rule
      ? clamp((reading / rule.threshold) * RULE_AT_THRESHOLD)
      : combineScores(
          live.map((frame) => ({
            score: frame.view.score,
            weight: frame.weight,
          })),
        );
    const decision = decide(
      score,
      bias,
      rule
        ? {
            ...settings,
            leanAt: RULE_AT_THRESHOLD,
            strongAt: RULE_STRONG,
          }
        : settings,
    );
    const proof = rule
      ? (view?.unseen ?? null)
      : complete
        ? await this.proofs.find(instrumentId, settings)
        : null;
    const anchor = live[1] ?? base;
    const { support, resistance } = nearestLevels(
      levelsOf(anchor.bars, anchor.atr * LEVEL_TOLERANCE),
      base.close,
    );
    return {
      instrumentId,
      symbol: instrument.symbol,
      verdict: decision.verdict,
      strong: decision.strong,
      proven: proof?.passed ?? false,
      score: round(score),
      reason: decision.reason,
      price: base.close,
      asOf: base.view.closedAt,
      frames: live.map((frame) => frame.view),
      missing: orderedFrames(settings)
        .map((frame) => frame.resolution)
        .filter((code) => live.every((item) => item.view.resolution !== code)),
      support,
      resistance,
      economy: seesEconomy ? economyView(factors, bias, decision) : null,
      news: bias?.blackout
        ? { title: bias.blackout.title, until: bias.blackout.until }
        : null,
      proof,
      edge: view,
      adopted: rule !== undefined,
    };
  }

  private frames(
    instrumentId: string,
    settings: AnalysisSettings,
    now: number,
  ): Promise<(LiveFrame | undefined)[]> {
    return Promise.all(
      orderedFrames(settings).map(async ({ resolution, weight }) => {
        const step = stepMs(resolution);
        const bars = await this.bars.closed(
          instrumentId,
          resolution,
          step,
          LIVE_BARS,
          now,
        );
        const last = readFrame(bars, settings.weights).at(-1);
        if (!last) return undefined;
        return {
          reading: last,
          weight,
          atr: last.atr,
          close: last.close,
          bars,
          view: {
            resolution,
            score: round(last.score),
            trend: round(last.trend),
            momentum: round(last.momentum),
            structure: round(last.structure),
            stretch: round(last.stretch),
            rsi: Math.round(last.rsi),
            closedAt: new Date(last.time + step).toISOString(),
          },
        };
      }),
    );
  }
}
