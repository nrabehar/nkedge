import { z } from 'zod';

export const MACRO_EVENTS_CHANNEL = 'nkedge:macro:events';

const macroEventSchema = z.object({
  kind: z.enum(['event', 'series', 'document', 'source']),
  id: z.string().min(1),
});

export type MacroChange = z.infer<typeof macroEventSchema>;

export const encodeMacroChange = (change: MacroChange): string =>
  JSON.stringify(change);

export const decodeMacroChange = (message: string): MacroChange | undefined => {
  try {
    const parsed = macroEventSchema.safeParse(JSON.parse(message));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};
