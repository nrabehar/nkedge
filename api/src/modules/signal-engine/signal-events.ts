import { z } from 'zod';

export const SIGNAL_EVENTS_CHANNEL = 'nkedge:signals:events';

const signalEventSchema = z.object({
  kind: z.enum(['signal', 'track']),
  id: z.string().min(1),
});

export type SignalEvent = z.infer<typeof signalEventSchema>;

export const encodeSignalEvent = (event: SignalEvent): string =>
  JSON.stringify(event);

export const decodeSignalEvent = (text: string): SignalEvent | undefined => {
  try {
    const parsed = signalEventSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};
