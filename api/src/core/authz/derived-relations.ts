import type { PrismaService } from '@core/database/prisma.service';
import type { DerivedResolver } from './engine/memory-source';
import type { Subject } from './engine/tuples';
import { PLATFORM_ID } from './nkedge-model';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uuids = (ids: string[]): string[] => ids.filter((id) => UUID.test(id));

const toPlatform: DerivedResolver = (ids) =>
  Promise.resolve(
    new Map(ids.map((id) => [id, [{ type: 'platform', id: PLATFORM_ID }]])),
  );

const parents = (
  rows: { id: string; parent: string }[],
  type: string,
): Map<string, Subject[]> =>
  new Map(rows.map((row) => [row.id, [{ type, id: row.parent }]]));

export const derivedRelations = (
  prisma: PrismaService,
): Map<string, DerivedResolver> =>
  new Map<string, DerivedResolver>([
    [
      'user#self',
      (ids) =>
        Promise.resolve(new Map(ids.map((id) => [id, [{ type: 'user', id }]]))),
    ],
    ['user#platform', toPlatform],
    ['service_account#platform', toPlatform],
    ['group#platform', toPlatform],
    ['data_source#platform', toPlatform],
    ['secret#platform', toPlatform],
    ['library_family#platform', toPlatform],
    [
      'instrument#source',
      async (ids) => {
        const rows = await prisma.instrument.findMany({
          where: { id: { in: uuids(ids) } },
          select: { id: true, sourceId: true },
        });
        return parents(
          rows.map((row) => ({ id: row.id, parent: row.sourceId })),
          'data_source',
        );
      },
    ],
    [
      'library_entry#family',
      async (ids) => {
        const rows = await prisma.libraryEntry.findMany({
          where: { id: { in: uuids(ids) } },
          select: { id: true, familyId: true },
        });
        return parents(
          rows.map((row) => ({ id: row.id, parent: row.familyId })),
          'library_family',
        );
      },
    ],
  ]);
