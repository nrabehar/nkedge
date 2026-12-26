import type { PrismaService } from '@core/database';

const LIBRARY_KIND = 'library';

export const loadLibrarySources = async (
  prisma: PrismaService,
): Promise<string[]> => {
  const rows = await prisma.libraryEntry.findMany({
    where: { enabled: true, family: { scriptKind: LIBRARY_KIND } },
    select: { source: true },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((row) => row.source);
};
