import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { stepMs } from '#/market-data';
import { eligibleResolutions } from './eligibility';
import { fingerprint } from './fingerprint';
import type { CatalogEntry } from './model-catalog.service';
import type { CompiledModel } from './model-compiler';
import type { TrackStatus } from './signal-states';
import type { FundamentalPolicy } from './fundamental-gate';

export interface TrackRow {
  id: string;
  modelId: string;
  instrumentId: string;
  resolution: string;
  status: string;
  reason: string | null;
  fingerprint: string;
  costPercent: { toNumber(): number } | null;
  mintick: { toNumber(): number } | null;
  anchorAt: Date | null;
  trustedFrom: Date | null;
  evaluatedTo: Date | null;
  publishFrom: Date | null;
  qualifiedAt: Date | null;
  checkedAt: Date | null;
}

export interface PlannedTrack {
  track: TrackRow;
  model: CompiledModel;
  policy: FundamentalPolicy;
  ticker: string;
  stepMs: number;
  fingerprint: string;
}

export interface BrokenTrack {
  track: TrackRow;
  reason: string;
  detail: string;
}

export interface TrackPlan {
  planned: PlannedTrack[];
  broken: BrokenTrack[];
  retired: TrackRow[];
}

interface Target {
  instrumentId: string;
  symbol: string;
  resolution: string;
}

const trackKey = (modelId: string, instrumentId: string, resolution: string) =>
  `${modelId}|${instrumentId}|${resolution}`;

const QUALIFYING: TrackStatus = 'qualifying';

@Injectable()
export class TrackPlanner {
  constructor(private readonly prisma: PrismaService) {}

  async plan(catalog: readonly CatalogEntry[]): Promise<TrackPlan> {
    const targets = await this.targets();
    const collected = [...new Set(targets.map((target) => target.resolution))];
    const wanted = new Map<
      string,
      {
        model: CompiledModel;
        policy: FundamentalPolicy;
        target: Target;
        print: string;
      }
    >();
    const failures = new Map<string, { reason: string; detail: string }>();
    for (const entry of catalog) {
      if (!entry.outcome.ok) {
        failures.set(entry.id, {
          reason: entry.outcome.reason,
          detail: entry.outcome.detail,
        });
        continue;
      }
      const { model } = entry.outcome;
      const resolutions = new Set(
        eligibleResolutions(
          model.resolutions.length > 0 ? model.resolutions : collected,
          collected,
        ),
      );
      for (const target of targets) {
        if (!resolutions.has(target.resolution)) continue;
        wanted.set(trackKey(model.id, target.instrumentId, target.resolution), {
          model,
          policy: entry.policy,
          target,
          print: fingerprint({
            source: model.source,
            libraries: model.libraries,
            params: model.params,
            resolution: target.resolution,
          }),
        });
      }
    }
    await this.createMissing(wanted);
    const tracks = await this.active();
    const planned: PlannedTrack[] = [];
    const retired: TrackRow[] = [];
    const broken: BrokenTrack[] = [];
    for (const track of tracks) {
      const failure = failures.get(track.modelId);
      if (failure) {
        broken.push({ track, ...failure });
        continue;
      }
      const want = wanted.get(
        trackKey(track.modelId, track.instrumentId, track.resolution),
      );
      if (!want) {
        retired.push(track);
        continue;
      }
      planned.push({
        track,
        model: want.model,
        policy: want.policy,
        ticker: want.target.symbol,
        stepMs: stepMs(track.resolution),
        fingerprint: want.print,
      });
    }
    return { planned, broken, retired };
  }

  private async targets(): Promise<Target[]> {
    const rows = await this.prisma.collectionTarget.findMany({
      where: {
        enabled: true,
        instrument: { tradeable: true, source: { enabled: true } },
      },
      select: {
        instrumentId: true,
        resolution: true,
        instrument: { select: { symbol: true } },
      },
    });
    return rows.map((row) => ({
      instrumentId: row.instrumentId,
      resolution: row.resolution,
      symbol: row.instrument.symbol,
    }));
  }

  private active(): Promise<TrackRow[]> {
    return this.prisma.signalTrack.findMany({
      where: { status: { not: 'retired' } },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async createMissing(
    wanted: ReadonlyMap<
      string,
      { model: CompiledModel; target: Target; print: string }
    >,
  ): Promise<void> {
    const known = await this.prisma.signalTrack.findMany({
      where: { status: { not: 'retired' } },
      select: { modelId: true, instrumentId: true, resolution: true },
    });
    const present = new Set(
      known.map((row) =>
        trackKey(row.modelId, row.instrumentId, row.resolution),
      ),
    );
    const missing = [...wanted]
      .filter(([key]) => !present.has(key))
      .map(([, want]) => want);
    if (missing.length === 0) return;
    await this.prisma.signalTrack.createMany({
      data: missing.map(({ model, target, print }) => ({
        modelId: model.id,
        instrumentId: target.instrumentId,
        resolution: target.resolution,
        status: QUALIFYING,
        fingerprint: print,
      })),
      skipDuplicates: true,
    });
    await this.prisma.signalTrack.updateMany({
      where: {
        status: 'retired',
        OR: missing.map(({ model, target }) => ({
          modelId: model.id,
          instrumentId: target.instrumentId,
          resolution: target.resolution,
        })),
      },
      data: { status: QUALIFYING, reason: null },
    });
  }
}
