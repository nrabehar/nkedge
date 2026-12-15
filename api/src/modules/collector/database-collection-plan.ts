import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import {
  providerTypeSchema,
  resolutionSchema,
} from '#/market-data/market-data.types';
import type { MarketDataProvider } from '#/market-data/providers/market-data-provider';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import { CollectionPlan, type CollectionTask } from './collector.ports';

const configSchema = z.record(z.string(), z.unknown());

interface CachedProvider {
  version: number;
  provider: MarketDataProvider;
}

interface SourceRow {
  id: string;
  name: string;
  provider: string;
  environment: string;
  config: unknown;
  updatedAt: Date;
}

@Injectable()
export class DatabaseCollectionPlan
  extends CollectionPlan
  implements OnApplicationShutdown
{
  private readonly logger = new Logger(DatabaseCollectionPlan.name);
  private readonly providers = new Map<string, CachedProvider>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly registry: ProviderRegistry,
  ) {
    super();
  }

  async tasks(): Promise<CollectionTask[]> {
    const targets = await this.prisma.collectionTarget.findMany({
      where: { enabled: true, instrument: { source: { enabled: true } } },
      include: { instrument: { include: { source: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const active = new Set<string>();
    const failed = new Set<string>();
    const tasks: CollectionTask[] = [];
    for (const target of targets) {
      const { instrument } = target;
      const { source } = instrument;
      active.add(source.id);
      if (failed.has(source.id)) continue;
      const resolution = resolutionSchema.safeParse(target.resolution);
      if (!resolution.success) {
        this.logger.error(
          `${source.name}: unknown resolution ${target.resolution}`,
        );
        continue;
      }
      const provider = await this.providerFor(source).catch(
        (error: unknown) => {
          failed.add(source.id);
          this.logger.error(`${source.name}: ${String(error)}`);
        },
      );
      if (!provider) continue;
      tasks.push({
        key: `${source.name}:${instrument.symbol}:${target.resolution}`,
        instrumentId: instrument.id,
        provider,
        symbol: instrument.symbol,
        resolution: resolution.data,
        since: target.since,
      });
    }
    await this.release(
      [...this.providers.keys()].filter((id) => !active.has(id)),
    );
    return tasks;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.release([...this.providers.keys()]);
  }

  private async providerFor(source: SourceRow): Promise<MarketDataProvider> {
    const version = source.updatedAt.getTime();
    const cached = this.providers.get(source.id);
    if (cached?.version === version) return cached.provider;
    const resolved = configSchema.parse(
      await this.vault.resolve(source.config),
    );
    const provider = this.registry.create(
      providerTypeSchema.parse(source.provider),
      {
        ...resolved,
        environment: source.environment,
      },
    );
    this.providers.set(source.id, { version, provider });
    if (cached) await cached.provider.dispose();
    return provider;
  }

  private async release(ids: string[]): Promise<void> {
    for (const id of ids) {
      const cached = this.providers.get(id);
      this.providers.delete(id);
      await cached?.provider.dispose();
    }
  }
}
