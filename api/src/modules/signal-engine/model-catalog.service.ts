import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import {
  compileModel,
  libraryIndex,
  type CompileOutcome,
  type ModelSource,
} from './model-compiler';
import {
  readFundamentalPolicy,
  type FundamentalPolicy,
} from './fundamental-gate';
import { readModelParams } from './model-params';
import { loadLibrarySources } from './library-sources';

export interface CatalogEntry {
  id: string;
  name: string;
  policy: FundamentalPolicy;
  outcome: CompileOutcome;
}

interface Cached {
  key: string;
  outcome: CompileOutcome;
}

@Injectable()
export class ModelCatalog {
  private readonly cache = new Map<string, Cached>();

  constructor(private readonly prisma: PrismaService) {}

  async enabled(): Promise<CatalogEntry[]> {
    const [models, libraries] = await Promise.all([
      this.prisma.signalModel.findMany({
        where: { enabled: true, entry: { enabled: true } },
        include: { entry: { select: { source: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      loadLibrarySources(this.prisma),
    ]);
    const index = libraryIndex(libraries);
    const libraryKey = [...index.values()].join('\u0000');
    const entries = models.map((row): CatalogEntry => {
      const source: ModelSource = {
        id: row.id,
        name: row.name,
        source: row.entry.source,
        params: readModelParams(row.params),
        resolutions: row.resolutions,
      };
      return {
        id: row.id,
        name: row.name,
        policy: readFundamentalPolicy(row.fundamentals),
        outcome: this.compile(source, index, libraryKey),
      };
    });
    const live = new Set(models.map((row) => row.id));
    for (const id of this.cache.keys())
      if (!live.has(id)) this.cache.delete(id);
    return entries;
  }

  private compile(
    source: ModelSource,
    index: ReadonlyMap<string, string>,
    libraryKey: string,
  ): CompileOutcome {
    const key = JSON.stringify([
      source.source,
      source.params,
      source.resolutions,
      libraryKey,
    ]);
    const cached = this.cache.get(source.id);
    if (cached?.key === key) return cached.outcome;
    const outcome = compileModel(source, index);
    this.cache.set(source.id, { key, outcome });
    return outcome;
  }
}
