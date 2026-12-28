import { z } from 'zod';

export const JOURNAL_EVENTS_CHANNEL = 'nkedge:journal:events';

const journalEventSchema = z.object({
  kind: z.enum(['closed', 'touched']),
  tradeId: z.string().min(1),
  owner: z.string().min(1),
});

export type JournalEvent = z.infer<typeof journalEventSchema>;

export const encodeJournalEvent = (event: JournalEvent): string =>
  JSON.stringify(event);
