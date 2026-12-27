import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';

const STORED_TABLES = [
  'events',
  'observations',
  'documents',
  'documentTones',
  'biasSnapshots',
  'aiCalls',
] as const;

type StoredTable = (typeof STORED_TABLES)[number];

export interface TableStorage {
  table: StoredTable;
  rows: number;
  bytes: number;
  oldest: string | null;
  newest: string | null;
}

interface StorageRecord {
  table: string;
  rows: bigint;
  bytes: bigint;
  oldest: Date | null;
  newest: Date | null;
}

const isStoredTable = (value: string): value is StoredTable =>
  STORED_TABLES.some((table) => table === value);

@Injectable()
export class MacroStorage {
  constructor(private readonly prisma: PrismaService) {}

  async tables(): Promise<TableStorage[]> {
    const rows = await this.prisma.$queryRaw<StorageRecord[]>`
      SELECT 'events' AS "table", count(*) AS "rows",
        pg_total_relation_size('"macro"."events"') AS "bytes",
        min("scheduled_at") AS "oldest", max("scheduled_at") AS "newest"
      FROM "macro"."events"
      UNION ALL
      SELECT 'observations', count(*),
        pg_total_relation_size('"macro"."observations"'),
        min("period"), max("period")
      FROM "macro"."observations"
      UNION ALL
      SELECT 'documents', count(*),
        pg_total_relation_size('"macro"."documents"'),
        min("published_at"), max("published_at")
      FROM "macro"."documents"
      UNION ALL
      SELECT 'documentTones', count(*),
        pg_total_relation_size('"macro"."document_tones"'),
        min("computed_at"), max("computed_at")
      FROM "macro"."document_tones"
      UNION ALL
      SELECT 'biasSnapshots', count(*),
        pg_total_relation_size('"macro"."bias_snapshots"'),
        min("computed_at"), max("computed_at")
      FROM "macro"."bias_snapshots"
      UNION ALL
      SELECT 'aiCalls', count(*),
        pg_total_relation_size('"ai"."calls"'),
        min("at"), max("at")
      FROM "ai"."calls"`;
    return rows.flatMap((row) =>
      isStoredTable(row.table)
        ? [
            {
              table: row.table,
              rows: Number(row.rows),
              bytes: Number(row.bytes),
              oldest: row.oldest?.toISOString() ?? null,
              newest: row.newest?.toISOString() ?? null,
            },
          ]
        : [],
    );
  }
}
