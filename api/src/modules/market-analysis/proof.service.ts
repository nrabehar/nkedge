import { createHash } from 'node:crypto';
import { setImmediate as breathe } from 'node:timers/promises';

import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';

import { REDIS_CLIENT } from '@core/redis';
import { stepMs } from '#/market-data';
import { orderedFrames, type AnalysisSettings } from './analysis-settings';
import { BarReader } from './bar-reader.service';
import { readFrame, WARMUP_BARS } from './frame-reading';
import type { Bar } from './indicators';
import { proveReadings, type FrameHistory, type Proof } from './proof';

const PREFIX = 'nkedge:analysis:proof:v1';
const DAY_MS = 86_400_000;
const HOUR_SECONDS = 3600;

const proofSchema = z.object({
  cases: z.number(),
  hitRate: z.number(),
  averageMove: z.number(),
  tStat: z.number(),
  goodPeriods: z.number(),
  periods: z.number(),
  horizonMinutes: z.number(),
  from: z.number(),
  to: z.number(),
  passed: z.boolean(),
});

const keyOf = (instrumentId: string, settings: AnalysisSettings): string => {
  const { frames, weights, leanAt, horizonBars, testDays } = settings;
  const { minCases, minTStat, periods, minGoodPeriods } = settings;
  const rules = createHash('sha256')
    .update(
      JSON.stringify([
        frames,
        weights,
        leanAt,
        horizonBars,
        testDays,
        minCases,
        minTStat,
        periods,
        minGoodPeriods,
      ]),
    )
    .digest('hex')
    .slice(0, 16);
  return `${PREFIX}:${instrumentId}:${rules}`;
};

@Injectable()
export class ProofService {
  private readonly logger = new Logger(ProofService.name);
  private readonly running = new Set<string>();
  private queue: Promise<void> = Promise.resolve();

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly bars: BarReader,
  ) {}

  async find(
    instrumentId: string,
    settings: AnalysisSettings,
  ): Promise<Proof | null> {
    const key = keyOf(instrumentId, settings);
    const stored = await this.redis.get(key);
    if (stored) return proofSchema.safeParse(JSON.parse(stored)).data ?? null;
    if (!this.running.has(key)) {
      this.running.add(key);
      this.queue = this.queue
        .then(() => this.store(key, instrumentId, settings))
        .catch((error: unknown) => {
          this.logger.error(`proof failed: ${String(error)}`);
        })
        .finally(() => this.running.delete(key));
    }
    return null;
  }

  private async store(
    key: string,
    instrumentId: string,
    settings: AnalysisSettings,
  ): Promise<void> {
    const proof = await this.compute(instrumentId, settings, Date.now());
    if (!proof) return;
    await this.redis.set(
      key,
      JSON.stringify(proof),
      'EX',
      settings.retestHours * HOUR_SECONDS,
    );
  }

  private async compute(
    instrumentId: string,
    settings: AnalysisSettings,
    now: number,
  ): Promise<Proof | undefined> {
    const from = now - settings.testDays * DAY_MS;
    let base: Bar[] = [];
    const frames: FrameHistory[] = [];
    for (const [index, frame] of orderedFrames(settings).entries()) {
      const step = stepMs(frame.resolution);
      const count =
        Math.ceil((settings.testDays * DAY_MS) / step) + WARMUP_BARS * 2;
      const bars = await this.bars.closed(
        instrumentId,
        frame.resolution,
        step,
        count,
        now,
      );
      if (index === 0) base = bars;
      frames.push({
        stepMs: step,
        weight: frame.weight,
        readings: readFrame(bars, settings.weights),
      });
      await breathe();
    }
    return proveReadings(base, frames, settings, from);
  }
}
