import { Injectable } from '@nestjs/common';

import { badRequest, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { VaultService } from '@core/vault';
import {
  ProviderRegistry,
  type MarketDataProvider,
  type ProviderDescriptor,
} from '#/market-data';
import { asConfig } from './admin.logic';

@Injectable()
export class SourceConnections {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly registry: ProviderRegistry,
  ) {}

  async source(id: string) {
    const row = await this.prisma.dataSource.findUnique({ where: { id } });
    if (!row) throw notFound('source_not_found');
    return row;
  }

  descriptorOf(type: string): ProviderDescriptor {
    const descriptor = this.registry.descriptor(type);
    if (!descriptor) throw badRequest('unknown_provider', type);
    return descriptor;
  }

  async withProvider<T>(
    id: string,
    use: (provider: MarketDataProvider) => Promise<T>,
  ): Promise<T> {
    const row = await this.source(id);
    const resolved = asConfig(await this.vault.resolve(row.config));
    const provider = this.registry.create(row.provider, { ...resolved });
    try {
      return await use(provider);
    } finally {
      await provider.dispose();
    }
  }
}
