import { Injectable } from '@nestjs/common';

import { badRequest, notFound } from '@common/errors/api.errors';
import { isMissingRecord, PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';
import type { Prisma } from '$prisma/client';
import { collectionWindow, storedSize } from '#/collector';
import {
  liveResolutions,
  ProviderRegistry,
  resolutionSchema,
  type Resolution,
} from '#/market-data';
import {
  coverageKey,
  liveStatus,
  summarizeCoverage,
  targetChanges,
  targetRows,
  targetStatus,
  unsupportedResolutions,
  type CoverageSummary,
} from './admin.logic';
import {
  MAX_BUDGET_BYTES,
  MIN_BUDGET_BYTES,
  type Budgets,
  type CreateTargets,
  type UpdateTarget,
  type UpdateTargets,
} from './admin.schemas';
import type { SignalView, StorageView, TargetView } from './admin.types';
import { SourceConnections } from './source-connections.service';

const TARGET_INCLUDE = {
  instrument: { include: { source: true, budget: true } },
} as const;

type TargetRow = Prisma.CollectionTargetGetPayload<{
  include: typeof TARGET_INCLUDE;
}>;

interface TargetContext {
  coverage: Map<string, CoverageSummary>;
  bytesPerBar: number;
  now: number;
  cycleMs: number;
}

@Injectable()
export class CollectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ProviderRegistry,
    private readonly config: ConfigService,
    private readonly connections: SourceConnections,
  ) {}

  async storage(): Promise<StorageView> {
    return {
      ...(await storedSize(this.prisma)),
      minBudget: MIN_BUDGET_BYTES,
      maxBudget: MAX_BUDGET_BYTES,
    };
  }

  async signals(bars: number): Promise<SignalView[]> {
    const rows = await this.prisma.$queryRaw<
      { id: string; closes: string[] }[]
    >`
      SELECT t."id", array_agg(c."close"::text ORDER BY c."time") AS "closes"
      FROM "collection"."targets" t
      CROSS JOIN LATERAL (
        SELECT "time", ("bid_close" + "ask_close") / 2 AS "close"
        FROM "market"."candles"
        WHERE "instrument_id" = t."instrument_id" AND "resolution" = t."resolution"
        ORDER BY "time" DESC
        LIMIT ${bars}
      ) c
      GROUP BY t."id"`;
    return rows.map((row) => ({ id: row.id, closes: row.closes.map(Number) }));
  }

  async targets(): Promise<TargetView[]> {
    const [{ bytesPerBar }, rows, intervals] = await Promise.all([
      storedSize(this.prisma),
      this.prisma.collectionTarget.findMany({
        include: TARGET_INCLUDE,
        orderBy: [{ createdAt: 'asc' }],
      }),
      this.prisma.coverage.findMany({
        select: {
          instrumentId: true,
          resolution: true,
          fromAt: true,
          toAt: true,
        },
      }),
    ]);
    const context: TargetContext = {
      coverage: summarizeCoverage(intervals),
      bytesPerBar,
      now: Date.now(),
      cycleMs: this.config.collector.intervalMs,
    };
    return rows.flatMap((row) => {
      const resolution = resolutionSchema.safeParse(row.resolution);
      return resolution.success
        ? [this.targetView(row, resolution.data, context)]
        : [];
    });
  }

  async createTargets(input: CreateTargets): Promise<{ created: number }> {
    const instruments = await this.prisma.instrument.findMany({
      where: { id: { in: input.instrumentIds } },
      select: { symbol: true, source: { select: { provider: true } } },
    });
    if (instruments.length !== new Set(input.instrumentIds).size) {
      throw notFound('instrument_not_found');
    }
    for (const instrument of instruments) {
      const unsupported = unsupportedResolutions(
        this.connections.descriptorOf(instrument.source.provider),
        input.resolutions,
      );
      if (unsupported.length > 0) {
        throw badRequest(
          'resolution_not_supported',
          `${instrument.symbol}: ${unsupported.join(', ')}`,
        );
      }
    }
    const result = await this.prisma.collectionTarget.createMany({
      data: targetRows(input.instrumentIds, input.resolutions, input.since),
      skipDuplicates: true,
    });
    return { created: result.count };
  }

  async updateTarget(id: string, patch: UpdateTarget): Promise<void> {
    try {
      await this.prisma.collectionTarget.update({
        where: { id },
        data: targetChanges(patch),
      });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('target_not_found');
      throw error;
    }
  }

  async updateTargets(input: UpdateTargets): Promise<{ updated: number }> {
    const result = await this.prisma.collectionTarget.updateMany({
      where: { id: { in: input.ids } },
      data: targetChanges(input.patch),
    });
    if (result.count !== new Set(input.ids).size) {
      throw notFound('target_not_found');
    }
    return { updated: result.count };
  }

  async setBudgets(input: Budgets): Promise<{ updated: number }> {
    const ids = [...new Set(input.instrumentIds)];
    const found = await this.prisma.instrument.count({
      where: { id: { in: ids } },
    });
    if (found !== ids.length) throw notFound('instrument_not_found');
    const { maxBytes } = input;
    await this.prisma.$transaction(async (tx) => {
      if (maxBytes === null) {
        await tx.collectionBudget.deleteMany({
          where: { instrumentId: { in: ids } },
        });
      } else {
        for (const instrumentId of ids) {
          await tx.collectionBudget.upsert({
            where: { instrumentId },
            create: { instrumentId, maxBytes: BigInt(maxBytes) },
            update: { maxBytes: BigInt(maxBytes) },
          });
        }
      }
      await tx.collectionTarget.updateMany({
        where: { instrumentId: { in: ids } },
        data: { measuredAt: null },
      });
    });
    return { updated: ids.length };
  }

  async deleteTarget(id: string): Promise<void> {
    try {
      await this.prisma.collectionTarget.delete({ where: { id } });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('target_not_found');
      throw error;
    }
  }

  private targetView(
    row: TargetRow,
    resolution: Resolution,
    context: TargetContext,
  ): TargetView {
    const source = row.instrument.source;
    const descriptor = this.registry.descriptor(source.provider);
    const live =
      descriptor !== undefined &&
      liveResolutions(descriptor).includes(resolution);
    const status = live
      ? liveStatus(
          {
            enabled: row.enabled,
            sourceEnabled: source.enabled,
            storedFrom: row.storedFrom,
            storedTo: row.storedTo,
          },
          context.now,
        )
      : targetStatus(
          {
            enabled: row.enabled,
            sourceEnabled: source.enabled,
            resolution,
            since: collectionWindow(row).since,
            coverage: context.coverage.get(
              coverageKey(row.instrumentId, row.resolution),
            ),
          },
          context.now,
          context.cycleMs,
        );
    return {
      id: row.id,
      instrumentId: row.instrumentId,
      symbol: row.instrument.symbol,
      source: source.name,
      resolution,
      live,
      since: row.since,
      enabled: row.enabled,
      ...status,
      budgetBytes: row.instrument.budget
        ? Number(row.instrument.budget.maxBytes)
        : undefined,
      retainedFrom: row.retainedFrom ?? undefined,
      storedBars: row.storedBars,
      storedBytes: Math.round(row.storedBars * context.bytesPerBar),
      storedFrom: row.storedFrom ?? undefined,
      storedTo: row.storedTo ?? undefined,
      measuredAt: row.measuredAt ?? undefined,
    };
  }
}
