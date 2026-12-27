import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { BiasReader, type InstrumentBias } from '#/macro-bias';
import { stepMs } from '#/market-data';
import type { AnalysisView, EconomyView, FrameView } from './analysis.types';
import { orderedFrames, type AnalysisSettings } from './analysis-settings';
import { AnalysisSettingsService } from './analysis-settings.service';
import { BarReader } from './bar-reader.service';
import { readFrame } from './frame-reading';
import type { Bar } from './indicators';
import { combineScores } from './proof';
import { ProofService } from './proof.service';
import { levelsOf, nearestLevels } from './swings';
import { decide, type Decision } from './verdict';

const LIVE_BARS = 600;
const LEVEL_TOLERANCE = 0.5;

interface LiveFrame {
  view: FrameView;
  weight: number;
  atr: number;
  close: number;
  bars: Bar[];
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

const economyView = (
  bias: InstrumentBias | undefined,
  decision: Decision,
): EconomyView | null =>
  bias && decision.economy
    ? {
        alignment: decision.economy.alignment,
        score: round(bias.score),
        proven: bias.score !== 0,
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
  ) {}

  async analyse(
    instrumentId: string,
    principal: Principal,
  ): Promise<AnalysisView | null> {
    const instrument = await this.prisma.instrument.findUnique({
      where: { id: instrumentId },
      select: { symbol: true },
    });
    if (!instrument) throw notFound('instrument_not_found');
    const settings = await this.settings.current();
    const now = Date.now();
    const [frames, bias, seesEconomy] = await Promise.all([
      this.frames(instrumentId, settings, now),
      this.bias.instrument(instrument.symbol),
      this.authz.check(principal, 'platform', PLATFORM_ID, 'use_fundamentals'),
    ]);
    const live = frames.filter((frame) => frame !== undefined);
    const [base] = live;
    if (!base) return null;
    const complete = live.length === settings.frames.length;
    const score = combineScores(
      live.map((frame) => ({ score: frame.view.score, weight: frame.weight })),
    );
    const decision = decide(score, bias, settings);
    const proof = complete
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
      economy: seesEconomy ? economyView(bias, decision) : null,
      news: bias?.blackout
        ? { title: bias.blackout.title, until: bias.blackout.until }
        : null,
      proof,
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
