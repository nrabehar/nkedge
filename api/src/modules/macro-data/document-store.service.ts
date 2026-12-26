import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { SourceDocument } from '#/macro-sources';

@Injectable()
export class DocumentStore {
  constructor(private readonly prisma: PrismaService) {}

  async save(
    sourceId: string,
    subject: string,
    documents: readonly SourceDocument[],
  ): Promise<string[]> {
    if (documents.length === 0) return [];
    const rows = await this.prisma.macroDocument.createManyAndReturn({
      data: documents.map((document) => ({ ...document, sourceId, subject })),
      skipDuplicates: true,
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }
}
