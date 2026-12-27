import { createHash } from 'node:crypto';
import { setImmediate as breathe } from 'node:timers/promises';

import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { PairFactors } from '#/macro-bias';
import { stepMs } from '#/market-data';
import { orderedFrames, type AnalysisSettings } from './analysis-settings';
import { BarReader } from './bar-reader.service';
import {
  ECONOMY_GROUPS,
  economyScore,
  STYLES,
  styleScore,
  type EconomyGroup,
  type Style,
} from './edge-rule';
import {
  edgeResultSchema,
  searchEdge,
  type EdgeData,
  type EdgeResult,
} from './edge-search';
import { readFrame, WARMUP_BARS, type FrameReading } from './frame-reading';
import { historyReady } from './history-ready';
import type { Bar } from './indicators';

const VERSION = 1;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export interface StoredEdge {
  computedAt: Date;
  current: boolean;
  result: EdgeResult;
}

const searchKey = (settings: AnalysisSettings): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        VERSION,
        settings.frames,
        settings.weights,
        settings.minCases,
        settings.minTStat,
        settings.periods,
        settings.minGoodPeriods,
        settings.search.days,
        settings.search.unseenPercent,
        settings.search.minUnseenCases,
      ]),
    )
    .digest('hex')
    .slice(0, 16);

@Injectable()
export class EdgeSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bars: BarReader,
    private readonly factors: PairFactors,
  ) {}

  async find(
    instrumentId: string,
    settings: AnalysisSettings,
  ): Promise<StoredEdge | undefined> {
    const row = await this.prisma.edgeSearch.findUnique({
      where: { instrumentId },
    });
    const result = edgeResultSchema.safeParse(row?.result).data;
    return row && result
      ? {
          computedAt: row.computedAt,
          current: row.settingsKey === searchKey(settings),
          result,
        }
      : undefined;
  }

  async ready(
    instrumentId: string,
    settings: AnalysisSettings,
    now: number,
  ): Promise<boolean> {
    const wanted = settings.frames.map((frame) => frame.resolution);
    const where = { instrumentId, resolution: { in: wanted } };
    const [targets, coverage] = await Promise.all([
      this.prisma.collectionTarget.findMany({
        where: { ...where, enabled: true },
        select: { resolution: true, since: true, createdAt: true },
      }),
      this.prisma.coverage.findMany({
        where,
        select: { resolution: true, fromAt: true, toAt: true },
      }),
    ]);
    return historyReady(
      wanted,
      targets.map((target) => ({
        resolution: target.resolution,
        since: target.since.getTime(),
        addedAt: target.createdAt.getTime(),
        ranges: coverage
          .filter((range) => range.resolution === target.resolution)
          .map((range) => ({
            from: range.fromAt.getTime(),
            to: range.toAt.getTime(),
          })),
      })),
      now - settings.search.days * DAY_MS,
      now,
    );
  }

  async run(
    instrument: { id: string; symbol: string },
    settings: AnalysisSettings,
    now: number,
  ): Promise<EdgeResult | undefined> {
    const data = await this.data(instrument, settings, now);
    if (!data) return undefined;
    const result = await searchEdge(
      data,
      { ...settings, ...settings.search },
      () => breathe(),
    );
    const values = {
      computedAt: new Date(now),
      settingsKey: searchKey(settings),
      result,
    };
    await this.prisma.edgeSearch.upsert({
      where: { instrumentId: instrument.id },
      create: { instrumentId: instrument.id, ...values },
      update: values,
    });
    return result;
  }

  private async data(
    instrument: { id: string; symbol: string },
    settings: AnalysisSettings,
    now: number,
  ): Promise<EdgeData | undefined> {
    const span = settings.search.days * DAY_MS;
    const frames: { step: number; readings: FrameReading[] }[] = [];
    let base: Bar[] = [];
    for (const [index, { resolution }] of orderedFrames(settings).entries()) {
      const step = stepMs(resolution);
      const bars = await this.bars.closed(
        instrument.id,
        resolution,
        step,
        Math.ceil(span / step) + WARMUP_BARS * 2,
        now,
      );
      if (index === 0) base = bars;
      frames.push({ step, readings: readFrame(bars, settings.weights) });
      await breathe();
    }
    const [first] = frames;
    if (!first || first.readings.length === 0) return undefined;
    const spreads = new Map(base.map((bar) => [bar.time, bar.spread]));
    base = [];
    const size = first.readings.length;
    const columns = {
      times: new Float64Array(size),
      closes: new Float64Array(size),
      spreads: new Float64Array(size),
      ranges: new Float64Array(size),
    };
    const styles = new Map<Style, Float64Array>(
      STYLES.map((style) => [style, new Float64Array(size)]),
    );
    const cursors = frames.map(() => -1);
    let count = 0;
    for (const reading of first.readings) {
      const closedAt = reading.time + first.step;
      const parts = frames.flatMap((frame, position) => {
        let cursor = cursors[position] ?? -1;
        while (
          (frame.readings[cursor + 1]?.time ?? Infinity) + frame.step <=
          closedAt
        )
          cursor += 1;
        cursors[position] = cursor;
        const found = frame.readings[cursor];
        return found ? [found] : [];
      });
      if (reading.time < now - span || parts.length < frames.length) continue;
      columns.times[count] = reading.time;
      columns.closes[count] = reading.close;
      columns.spreads[count] = spreads.get(reading.time) ?? 0;
      columns.ranges[count] = reading.atr;
      for (const [style, values] of styles)
        values[count] = styleScore(style, parts);
      count += 1;
    }
    frames.length = 0;
    const times = columns.times.slice(0, count);
    return {
      stepMs: first.step,
      times,
      closes: columns.closes.slice(0, count),
      spreads: columns.spreads.slice(0, count),
      ranges: columns.ranges.slice(0, count),
      styles: new Map(
        [...styles].map(([style, values]) => [style, values.slice(0, count)]),
      ),
      economy: await this.economy(instrument.symbol, times, first.step, now),
    };
  }

  private async economy(
    symbol: string,
    times: Float64Array,
    step: number,
    now: number,
  ): Promise<Map<EconomyGroup, Float64Array>> {
    const hourOf = (time: number): number =>
      Math.floor((time + step) / HOUR_MS) * HOUR_MS;
    const hours = [...new Set(times.map(hourOf))];
    const values = await this.factors.replay(symbol, hours, now);
    if (!values) return new Map();
    const at = new Map(hours.map((hour, index) => [hour, values[index] ?? {}]));
    return new Map(
      ECONOMY_GROUPS.map((group) => [
        group,
        times.map((time) => economyScore(group, at.get(hourOf(time)) ?? {})),
      ]),
    );
  }
}
