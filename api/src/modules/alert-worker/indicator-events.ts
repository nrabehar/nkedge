import { z } from 'zod';

import type { IndicatorEvent } from './indicator-job';

const MAX_TOLD = 40;

const stateSchema = z.object({
  seen: z.number(),
  told: z.array(z.string()),
});
export type IndicatorState = z.infer<typeof stateSchema>;

export const readIndicatorState = (
  stored: unknown,
): IndicatorState | undefined => {
  const parsed = stateSchema.safeParse(stored);
  return parsed.success ? parsed.data : undefined;
};

export interface FreshEvent {
  at: number;
  text: string;
}

export const freshEvents = (
  events: readonly IndicatorEvent[],
  times: readonly number[],
  closedTo: number,
  start: IndicatorState,
): { fresh: FreshEvent[]; state: IndicatorState } => {
  const told = new Set(start.told);
  const fresh: FreshEvent[] = [];
  for (const event of events) {
    const at = times[event.bar];
    if (at === undefined || at <= start.seen) continue;
    const key = `${at.toString()}|${event.text}`;
    if (told.has(key)) continue;
    told.add(key);
    fresh.push({ at, text: event.text });
  }
  const seen = Math.max(start.seen, closedTo);
  return {
    fresh,
    state: {
      seen,
      told: [...told]
        .filter((key) => Number(key.split('|')[0]) > seen)
        .slice(-MAX_TOLD),
    },
  };
};
