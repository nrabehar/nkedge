import { z } from 'zod';

const LEAVES_AFTER_MS = 10 * 60_000;

const membersSchema = z.object({
  asks: z.string(),
  inside: z.record(z.string(), z.number().nullable()),
});
export type ListMembers = z.infer<typeof membersSchema>;

export const readMembers = (stored: unknown): ListMembers | undefined => {
  const parsed = membersSchema.safeParse(stored);
  return parsed.success ? parsed.data : undefined;
};

export interface ListReading {
  asks: string;
  matches: readonly string[];
  unknown: readonly string[];
}

export interface ListChange {
  members: ListMembers;
  joined: string[];
  left: string[];
}

export const followList = (
  before: ListMembers | undefined,
  reading: ListReading,
  known: { has: (id: string) => boolean },
  now: number,
): ListChange => {
  const { asks, matches } = reading;
  const inside: ListMembers['inside'] = Object.fromEntries(
    matches.map((id) => [id, null]),
  );
  if (before?.asks !== asks) {
    return { members: { asks, inside }, joined: [], left: [] };
  }
  const unsure = new Set(reading.unknown);
  const left: string[] = [];
  for (const [id, outSince] of Object.entries(before.inside)) {
    if (id in inside || !known.has(id)) continue;
    const since = unsure.has(id) ? outSince : (outSince ?? now);
    if (since !== null && !unsure.has(id) && now - since >= LEAVES_AFTER_MS) {
      left.push(id);
    } else {
      inside[id] = since;
    }
  }
  return {
    members: { asks, inside },
    joined: matches.filter((id) => !(id in before.inside)),
    left,
  };
};
