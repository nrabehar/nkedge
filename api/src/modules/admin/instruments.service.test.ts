import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@core/database';
import type { AdminVisibility } from './admin-visibility.service';
import { InstrumentsService } from './instruments.service';
import type { SourceConnections } from './source-connections.service';

describe('registerInstruments', () => {
  it('registers an instrument for collection while its market is closed', async () => {
    const upsert = vi.fn().mockResolvedValue({ id: 'gold-id' });
    const createMany = vi.fn();
    const provider = {
      listInstruments: () =>
        Promise.resolve([
          {
            symbol: 'GOLD',
            name: 'Gold',
            type: 'COMMODITIES',
            status: 'closed',
          },
        ]),
    };
    const connections = {
      withProvider: (_id: string, run: (value: unknown) => unknown) =>
        run(provider),
      source: () => Promise.resolve({ provider: 'capital' }),
      descriptorOf: () => ({ resolutions: [{ code: 'M1' }] }),
    };
    const service = new InstrumentsService(
      {
        instrument: { upsert },
        collectionTarget: { createMany },
      } as unknown as PrismaService,
      {} as AdminVisibility,
      connections as unknown as SourceConnections,
    );

    const result = await service.registerInstruments('source-id', ['GOLD']);

    expect(result).toEqual({ registered: ['GOLD'], missing: [] });
    expect(upsert).toHaveBeenCalledWith({
      where: { sourceId_symbol: { sourceId: 'source-id', symbol: 'GOLD' } },
      create: {
        sourceId: 'source-id',
        symbol: 'GOLD',
        name: 'Gold',
        type: 'COMMODITIES',
      },
      update: { name: 'Gold', type: 'COMMODITIES', tradeable: true },
    });
    expect(createMany).toHaveBeenCalledOnce();
  });
});
