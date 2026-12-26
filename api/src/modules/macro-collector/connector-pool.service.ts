import { Injectable } from '@nestjs/common';

import { HostPacer } from '@core/http';
import { VaultService } from '@core/vault';
import { createConnector, type Connector } from '#/macro-sources';

export interface SourceRecord {
  id: string;
  name: string;
  connector: string;
  config: unknown;
  updatedAt: Date;
}

interface PooledConnector {
  version: number;
  connector: Connector;
}

@Injectable()
export class ConnectorPool {
  private readonly pacer = new HostPacer();
  private readonly pool = new Map<string, PooledConnector>();

  constructor(private readonly vault: VaultService) {}

  async connectorOf(source: SourceRecord): Promise<Connector> {
    const version = source.updatedAt.getTime();
    const pooled = this.pool.get(source.id);
    if (pooled?.version === version) return pooled.connector;
    const config = await this.vault.resolve(source.config);
    const connector = createConnector(source.connector, config, this.pacer);
    this.pool.set(source.id, { version, connector });
    return connector;
  }

  forget(activeIds: ReadonlySet<string>): void {
    for (const id of this.pool.keys()) {
      if (!activeIds.has(id)) this.pool.delete(id);
    }
  }
}
