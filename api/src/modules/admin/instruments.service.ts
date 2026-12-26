import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { collectableResolutions } from '#/market-data';
import { AdminVisibility } from './admin-visibility.service';
import { matchSymbols, targetRows } from './admin.logic';
import type {
  InstrumentView,
  RegisterResult,
  RemoteInstrument,
} from './admin.types';
import { SourceConnections } from './source-connections.service';

interface FoundInstrument {
  symbol: string;
  name: string;
  type: string;
  tradeable: boolean;
}

@Injectable()
export class InstrumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visibility: AdminVisibility,
    private readonly connections: SourceConnections,
  ) {}

  async instruments(principal: Principal): Promise<InstrumentView[]> {
    const all = await this.prisma.instrument.findMany({
      include: { source: { select: { name: true } } },
      orderBy: [{ symbol: 'asc' }],
    });
    const allowed = await this.visibility.visibleIds(
      principal,
      'instrument',
      all.map((row) => row.id),
      'manage',
    );
    return all
      .filter((row) => allowed.has(row.id))
      .map((row) => ({
        id: row.id,
        symbol: row.symbol,
        name: row.name,
        type: row.type,
        source: row.source.name,
        tradeable: row.tradeable,
      }));
  }

  async remoteInstruments(
    sourceId: string,
    query: string | undefined,
  ): Promise<RemoteInstrument[]> {
    const remote = await this.connections.withProvider(sourceId, (provider) =>
      provider.listInstruments(query),
    );
    const known = await this.prisma.instrument.findMany({
      where: { sourceId },
      select: { symbol: true },
    });
    const registered = new Set(known.map((row) => row.symbol));
    return remote.map((item) => ({
      ...item,
      registered: registered.has(item.symbol),
    }));
  }

  async registerInstruments(
    sourceId: string,
    symbols: readonly string[],
  ): Promise<RegisterResult> {
    const { found, missing } = await this.lookUp(sourceId, symbols);
    const source = await this.connections.source(sourceId);
    const descriptor = this.connections.descriptorOf(source.provider);
    const instrumentIds: string[] = [];
    for (const item of found) {
      const row = await this.prisma.instrument.upsert({
        where: { sourceId_symbol: { sourceId, symbol: item.symbol } },
        create: { sourceId, ...item },
        update: { name: item.name, type: item.type, tradeable: item.tradeable },
      });
      instrumentIds.push(row.id);
    }
    if (instrumentIds.length > 0) {
      await this.prisma.collectionTarget.createMany({
        data: targetRows(
          instrumentIds,
          collectableResolutions(descriptor),
          new Date(0),
        ),
        skipDuplicates: true,
      });
    }
    return { registered: found.map((item) => item.symbol), missing };
  }

  async deleteInstrument(id: string): Promise<void> {
    const found = await this.prisma.instrument.findUnique({ where: { id } });
    if (!found) throw notFound('instrument_not_found');
    await this.prisma.$transaction([
      this.prisma.candle.deleteMany({ where: { instrumentId: id } }),
      this.prisma.coverage.deleteMany({ where: { instrumentId: id } }),
      this.prisma.collectionTarget.deleteMany({ where: { instrumentId: id } }),
      this.prisma.relationship.deleteMany({
        where: {
          OR: [
            { objectType: 'instrument', objectId: id },
            { subjectType: 'instrument', subjectId: id },
          ],
        },
      }),
      this.prisma.instrument.delete({ where: { id } }),
    ]);
  }

  private async lookUp(
    sourceId: string,
    symbols: readonly string[],
  ): Promise<{ found: FoundInstrument[]; missing: string[] }> {
    const found: FoundInstrument[] = [];
    const missing: string[] = [];
    await this.connections.withProvider(sourceId, async (provider) => {
      for (const symbol of symbols) {
        const result = matchSymbols(
          [symbol],
          await provider.listInstruments(symbol),
        );
        found.push(...result.found);
        missing.push(...result.missing);
      }
    });
    return { found, missing };
  }
}
