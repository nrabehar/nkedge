import type { PrismaService } from '@core/database/prisma.service';

export interface StoredSize {
  bytes: number;
  bars: number;
  bytesPerBar: number;
}

export const storedSize = async (
  prisma: PrismaService,
): Promise<StoredSize> => {
  const rows = await prisma.$queryRaw<{ bytes: bigint; bars: bigint }[]>`
    SELECT pg_total_relation_size('"market"."candles"') AS "bytes",
      (SELECT coalesce(sum("stored_bars"), 0) FROM "collection"."targets") AS "bars"`;
  const bytes = Number(rows[0]?.bytes ?? 0);
  const bars = Number(rows[0]?.bars ?? 0);
  return { bytes, bars, bytesPerBar: bars === 0 ? 0 : bytes / bars };
};
