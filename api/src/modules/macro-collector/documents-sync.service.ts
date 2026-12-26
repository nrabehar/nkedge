import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { DocumentStore } from '#/macro-data';
import type { DocumentsConnector } from '#/macro-sources';
import { MacroPublisher } from './macro-publisher.service';

const subjectSchema = z.object({ subject: z.string() });

export interface DocumentsRun {
  sourceId: string;
  connector: DocumentsConnector;
  config: unknown;
}

@Injectable()
export class DocumentsSync {
  constructor(
    private readonly documents: DocumentStore,
    private readonly publisher: MacroPublisher,
  ) {}

  async run(run: DocumentsRun): Promise<void> {
    const subject = subjectSchema.parse(run.config).subject;
    const created = await this.documents.save(
      run.sourceId,
      subject,
      await run.connector.documents(),
    );
    await this.publisher.announce('document', created);
  }
}
