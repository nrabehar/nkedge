import { Injectable } from '@nestjs/common';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import {
  isMissingRecord,
  isUniqueViolation,
  PrismaService,
} from '@core/database';
import {
  compileModel,
  libraryIndex,
  loadLibrarySources,
  readFundamentalPolicy,
  readModelParams,
} from '#/signal-engine';
import type { CreateModel, UpdateModel } from './signals.schemas';
import type { ModelView, StrategyView } from './signals.types';

const STRATEGY_KIND = 'strategy';

interface ModelRow {
  id: string;
  entryId: string;
  name: string;
  params: unknown;
  fundamentals: unknown;
  resolutions: string[];
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  entry: { name: string };
  tracks: { status: string }[];
}

const countStatuses = (
  tracks: readonly { status: string }[],
): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const track of tracks)
    counts[track.status] = (counts[track.status] ?? 0) + 1;
  return counts;
};

const modelView = (row: ModelRow): ModelView => ({
  id: row.id,
  entryId: row.entryId,
  strategy: row.entry.name,
  name: row.name,
  params: readModelParams(row.params),
  fundamentals: readFundamentalPolicy(row.fundamentals),
  resolutions: row.resolutions,
  enabled: row.enabled,
  tracks: countStatuses(row.tracks),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const modelInclude = {
  entry: { select: { name: true } },
  tracks: { select: { status: true } },
} as const;

@Injectable()
export class SignalModelsService {
  constructor(private readonly prisma: PrismaService) {}

  async models(): Promise<ModelView[]> {
    const rows = await this.prisma.signalModel.findMany({
      include: modelInclude,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(modelView);
  }

  async strategies(): Promise<StrategyView[]> {
    const [entries, libraries] = await Promise.all([
      this.prisma.libraryEntry.findMany({
        where: { enabled: true, family: { scriptKind: STRATEGY_KIND } },
        select: { id: true, name: true, source: true },
        orderBy: { name: 'asc' },
      }),
      loadLibrarySources(this.prisma),
    ]);
    const index = libraryIndex(libraries);
    return entries.map((entry) => {
      const outcome = compileModel(
        {
          id: entry.id,
          name: entry.name,
          source: entry.source,
          params: {},
          resolutions: [],
        },
        index,
      );
      return {
        id: entry.id,
        name: entry.name,
        runnable: outcome.ok,
        problem: outcome.ok ? null : outcome.detail,
        params: outcome.ok
          ? outcome.model.analysis.params.map((param) => ({
              name: param.name,
              label: param.label,
              kind: param.kind,
              defaultValue: param.defaultValue,
            }))
          : [],
      };
    });
  }

  async create(input: CreateModel): Promise<ModelView> {
    await this.requireStrategy(input.entryId);
    try {
      const row = await this.prisma.signalModel.create({
        data: input,
        include: modelInclude,
      });
      return modelView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('model_name_taken');
      throw error;
    }
  }

  async update(id: string, input: UpdateModel): Promise<ModelView> {
    try {
      const row = await this.prisma.signalModel.update({
        where: { id },
        data: input,
        include: modelInclude,
      });
      return modelView(row);
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('model_not_found');
      if (isUniqueViolation(error)) throw conflict('model_name_taken');
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const signals = await this.prisma.signal.count({
      where: { track: { modelId: id } },
    });
    if (signals > 0) throw conflict('model_has_signals');
    try {
      await this.prisma.signalModel.delete({ where: { id } });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('model_not_found');
      throw error;
    }
  }

  private async requireStrategy(entryId: string): Promise<void> {
    const entry = await this.prisma.libraryEntry.findFirst({
      where: { id: entryId, family: { scriptKind: STRATEGY_KIND } },
      select: { id: true },
    });
    if (!entry) throw badRequest('not_a_strategy');
  }
}
