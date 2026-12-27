import { Injectable, Logger } from '@nestjs/common';
import type { Candle } from '@nkedge/script';

import { Prisma } from '$prisma/client';
import { PrismaService } from '@core/database';
import { BiasReader, PairFactors } from '#/macro-bias';
import { judgeSignal, type BiasReading } from './fundamental-gate';
import { nextLiveStatus } from './live-record';
import {
  closedBars,
  continuousTail,
  halfSpreadPercent,
  mintickOf,
  toMidCandle,
} from './market-bars';
import { MarketHistory } from './market-history.service';
import { isProven, qualify, type TimedResult } from './qualification';
import { reconcile, type SignalChange } from './reconcile';
import type { Replay } from './replay';
import { agreesSince, anchorIndex, checkIndex } from './replay-window';
import { runStrategy, type RunTerms } from './script-runner';
import type { SignalSettings } from './signal-settings';
import { runningStatus, type TrackStatus } from './signal-states';
import { trialOutcome } from './trial';
import { SignalStore, type SignalJudge } from './signal-store.service';
import type {
  BrokenTrack,
  PlannedTrack,
  TrackRow,
} from './track-planner.service';

const WAITING_RETRY_MS = 10 * 60_000;
const UNANCHORED_LIMIT = 4;
const JUDGE_WINDOW_STEPS = 2;

type TrackPatch = Parameters<PrismaService['signalTrack']['update']>[0]['data'];

export interface TestCounts {
  tests: number;
  trials: number;
}

interface Window {
  anchorAt: number;
  trustedFrom: number;
}

const closeOf = (
  candles: readonly Candle[],
  index: number,
  stepMs: number,
): number => (candles[index]?.time ?? 0) + stepMs;

const resultsOf = (replay: Replay): TimedResult[] =>
  replay.trades.flatMap((trade) =>
    trade.exitAt === undefined || trade.resultPercent === undefined
      ? []
      : [
          {
            time: trade.exitAt,
            percent: trade.resultPercent,
            heldMinutes: (trade.exitAt - trade.entryAt) / 60_000,
          },
        ],
  );

@Injectable()
export class TrackEvaluator {
  private readonly logger = new Logger(TrackEvaluator.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly history: MarketHistory,
    private readonly store: SignalStore,
    private readonly bias: BiasReader,
    private readonly factors: PairFactors,
  ) {}

  async evaluate(
    planned: PlannedTrack,
    settings: SignalSettings,
    counts: TestCounts,
    now: number,
  ): Promise<void> {
    const { track } = planned;
    if (track.fingerprint !== planned.fingerprint) {
      await this.reset(track, planned.fingerprint, now);
      return;
    }
    if (runningStatus(track.status)) {
      await this.advance(planned, settings, counts.trials, now);
      return;
    }
    if (this.qualificationDue(planned, settings, now)) {
      await this.qualify(planned, settings, counts.tests, now);
    }
  }

  async retire(track: TrackRow, now: number): Promise<void> {
    await this.stop(track, 'retired', null, now);
  }

  async breakDown(broken: BrokenTrack, now: number): Promise<void> {
    const { track, reason, detail } = broken;
    if (track.status === 'failed' && track.reason === reason) return;
    this.logger.warn(`track ${track.id} failed: ${reason} ${detail}`);
    await this.stop(track, 'failed', reason, now);
  }

  private qualificationDue(
    planned: PlannedTrack,
    settings: SignalSettings,
    now: number,
  ): boolean {
    const { track } = planned;
    const checked = track.checkedAt?.getTime();
    if (checked === undefined || track.status === 'qualifying') return true;
    if (track.status === 'waiting') return now - checked >= WAITING_RETRY_MS;
    if (track.status === 'rejected' || track.status === 'failed') {
      return now - checked >= settings.requalifyAfterBars * planned.stepMs;
    }
    return false;
  }

  private async reset(
    track: TrackRow,
    print: string,
    now: number,
  ): Promise<void> {
    await this.store.abandon(track.id, new Date(now));
    await this.save(track.id, {
      status: 'qualifying',
      reason: null,
      fingerprint: print,
      costPercent: null,
      mintick: null,
      anchorAt: null,
      trustedFrom: null,
      evaluatedTo: null,
      publishFrom: null,
      qualification: Prisma.DbNull,
      qualifiedAt: null,
      checkedAt: null,
    });
  }

  private async stop(
    track: TrackRow,
    status: TrackStatus,
    reason: string | null,
    now: number,
  ): Promise<void> {
    await this.store.abandon(track.id, new Date(now));
    await this.save(track.id, { status, reason, checkedAt: new Date(now) });
  }

  private async qualify(
    planned: PlannedTrack,
    settings: SignalSettings,
    tests: number,
    now: number,
  ): Promise<void> {
    const { track, stepMs } = planned;
    const series = {
      instrumentId: track.instrumentId,
      resolution: track.resolution,
    };
    const [slice, covered] = await Promise.all([
      this.history.latest(series, settings.maxQualificationBars),
      this.history.covered(series),
    ]);
    const bars = continuousTail(closedBars(slice.bars, stepMs, now), covered);
    const checkedAt = new Date(now);
    if (bars.length < settings.minHistoryBars) {
      await this.save(track.id, {
        status: 'waiting',
        reason: 'not_enough_history',
        checkedAt,
      });
      return;
    }
    const candles = bars.map(toMidCandle);
    const terms: RunTerms = {
      analysis: planned.model.analysis,
      params: planned.model.params,
      ticker: planned.ticker,
      stepMs,
      mintick: mintickOf(slice.prices),
      costPercent: halfSpreadPercent(bars),
    };
    const reference = runStrategy(terms, candles);
    if (!reference.ok) {
      await this.save(track.id, {
        status: 'failed',
        reason: reference.reason,
        checkedAt,
      });
      return;
    }
    const last = candles.length - 1;
    const result = qualify(
      resultsOf(reference.replay),
      {
        from: candles[0]?.time ?? 0,
        to: closeOf(candles, last, stepMs),
        bars: candles.length,
      },
      settings,
      tests,
    );
    const common = {
      costPercent: terms.costPercent,
      mintick: terms.mintick,
      qualification: {
        ...result,
        curve: result.curve.map((point) => ({ ...point })),
      },
      checkedAt,
    };
    if (result.reasons.length > 0) {
      await this.save(track.id, {
        ...common,
        status: 'rejected',
        reason: result.reasons.join(','),
      });
      return;
    }
    const window = this.anchor(
      terms,
      candles,
      reference.replay,
      settings.maxReplayBars,
      stepMs,
    );
    if (!window) {
      await this.save(track.id, {
        ...common,
        status: 'rejected',
        reason: 'not_reproducible',
      });
      return;
    }
    const status = isProven(result) ? 'live' : 'trial';
    await this.save(track.id, {
      ...common,
      status,
      reason: status === 'trial' ? 'may_be_luck' : null,
      anchorAt: new Date(window.anchorAt),
      trustedFrom: new Date(window.trustedFrom),
      publishFrom: new Date(reference.replay.lastCloseAt),
      evaluatedTo: new Date(candles[last]?.time ?? 0),
      qualifiedAt: checkedAt,
    });
    this.logger.log(
      `track ${track.id} is now ${status} on ${result.trades} trades`,
    );
  }

  private anchor(
    terms: RunTerms,
    candles: readonly Candle[],
    reference: Replay,
    replayBars: number,
    stepMs: number,
  ): Window | undefined {
    const start = anchorIndex(candles.length, replayBars);
    const anchorAt = candles[start]?.time ?? 0;
    if (start === 0) {
      return { anchorAt, trustedFrom: closeOf(candles, 0, stepMs) };
    }
    const candidate = runStrategy(terms, candles.slice(start));
    const trustedFrom = closeOf(
      candles,
      checkIndex(candles.length, start),
      stepMs,
    );
    if (
      !candidate.ok ||
      !agreesSince(reference, candidate.replay, trustedFrom)
    ) {
      return undefined;
    }
    return { anchorAt, trustedFrom };
  }

  private async advance(
    planned: PlannedTrack,
    settings: SignalSettings,
    trials: number,
    now: number,
  ): Promise<void> {
    const { track, stepMs } = planned;
    const anchorAt = track.anchorAt?.getTime();
    const trustedFrom = track.trustedFrom?.getTime();
    const publishFrom = track.publishFrom?.getTime();
    const evaluatedTo = track.evaluatedTo?.getTime();
    if (
      anchorAt === undefined ||
      trustedFrom === undefined ||
      publishFrom === undefined
    ) {
      await this.save(track.id, {
        status: 'qualifying',
        reason: 'missing_anchor',
      });
      return;
    }
    const series = {
      instrumentId: track.instrumentId,
      resolution: track.resolution,
    };
    const newest = await this.history.newest(series);
    if (newest === undefined || newest + stepMs > now) return;
    if (evaluatedTo !== undefined && newest <= evaluatedTo) return;
    const [slice, covered] = await Promise.all([
      this.history.since(series, anchorAt),
      this.history.covered(series),
    ]);
    const bars = closedBars(slice.bars, stepMs, now);
    if (continuousTail(bars, covered).length !== bars.length) {
      if (track.reason !== 'data_gap')
        await this.save(track.id, { reason: 'data_gap' });
      return;
    }
    const candles = bars.map(toMidCandle);
    const terms: RunTerms = {
      analysis: planned.model.analysis,
      params: planned.model.params,
      ticker: planned.ticker,
      stepMs,
      mintick: track.mintick?.toNumber() ?? 0.01,
      costPercent: track.costPercent?.toNumber() ?? 0,
    };
    const outcome = runStrategy(terms, candles);
    if (!outcome.ok) {
      this.logger.warn(
        `track ${track.id} failed: ${outcome.reason} ${outcome.detail}`,
      );
      await this.stop(track, 'failed', outcome.reason, now);
      return;
    }
    const stamp = new Date(now);
    const stored = await this.store.comparable(track.id, trustedFrom);
    const changes = reconcile(stored, outcome.replay, {
      trustedFrom,
      publishFrom,
    });
    const judge = await this.judge(planned, changes, now);
    await this.store.apply(
      track.id,
      changes,
      track.status === 'live',
      stamp,
      judge,
    );
    const results = await this.store.closedResults(
      track.id,
      track.qualifiedAt ?? new Date(publishFrom),
    );
    const running = runningStatus(track.status) ?? 'suspended';
    const trial =
      running === 'trial' ? trialOutcome(results, trials, settings) : undefined;
    if (trial === 'lost') {
      this.logger.log(`track ${track.id} lost money on trial`);
      await this.stop(track, 'rejected', 'trial_lost', now);
      return;
    }
    const status =
      running === 'trial'
        ? trial === 'proven'
          ? 'live'
          : 'trial'
        : nextLiveStatus(running, results, settings);
    const window = this.reanchor(
      terms,
      candles,
      outcome.replay,
      settings.maxReplayBars,
      stepMs,
    );
    if (!window && candles.length > UNANCHORED_LIMIT * settings.maxReplayBars) {
      await this.stop(track, 'failed', 'not_reproducible', now);
      return;
    }
    await this.save(track.id, {
      status,
      reason: status === 'trial' ? 'may_be_luck' : null,
      evaluatedTo: new Date(newest),
      checkedAt: stamp,
      ...(window
        ? {
            anchorAt: new Date(window.anchorAt),
            trustedFrom: new Date(window.trustedFrom),
          }
        : {}),
    });
    if (status !== track.status) {
      this.logger.log(`track ${track.id} is now ${status}`);
    }
  }

  private reanchor(
    terms: RunTerms,
    candles: readonly Candle[],
    replay: Replay,
    replayBars: number,
    stepMs: number,
  ): Window | undefined {
    if (candles.length <= replayBars) return undefined;
    return this.anchor(terms, candles, replay, replayBars, stepMs);
  }

  private async judge(
    planned: PlannedTrack,
    changes: readonly SignalChange[],
    now: number,
  ): Promise<SignalJudge | undefined> {
    const { policy, stepMs, track } = planned;
    if (policy.mode === 'off') return undefined;
    const fresh = (signaledAt: number): boolean =>
      now - signaledAt <= JUDGE_WINDOW_STEPS * stepMs;
    const needed = changes.some(
      (change) => change.kind === 'create' && fresh(change.signal.signaledAt),
    );
    if (!needed) return undefined;
    const reading = await this.reading(track.instrumentId);
    return (signal) =>
      fresh(signal.signaledAt)
        ? judgeSignal(signal.side, reading, policy)
        : null;
  }

  private async reading(
    instrumentId: string,
  ): Promise<BiasReading | undefined> {
    try {
      const found = await this.bias.instrumentById(instrumentId);
      if (!found) return undefined;
      return {
        factors: await this.factors.latest(found.symbol),
        score: found.score,
        computedAt: found.computedAt,
        blackout: found.blackout
          ? { title: found.blackout.title, until: found.blackout.until }
          : null,
      };
    } catch (error) {
      this.logger.warn(`bias unavailable: ${String(error)}`);
      return undefined;
    }
  }

  private async save(id: string, data: TrackPatch): Promise<void> {
    await this.prisma.signalTrack.update({ where: { id }, data });
    await this.store.announce([{ kind: 'track', id }]);
  }
}
