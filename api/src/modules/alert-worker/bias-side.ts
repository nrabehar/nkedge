import { z } from 'zod';

const REARM_SHARE = 0.8;

export type BiasSide = 'up' | 'down' | 'none';

const stateSchema = z.object({
  side: z.enum(['up', 'down', 'none']).optional(),
});

export const readBiasSide = (stored: unknown): BiasSide | undefined => {
  const parsed = stateSchema.safeParse(stored);
  return parsed.success ? parsed.data.side : undefined;
};

export const nextBiasSide = (
  score: number,
  strength: number,
  before: BiasSide | undefined,
): BiasSide => {
  if (score >= strength) return 'up';
  if (score <= -strength) return 'down';
  const stay = strength * REARM_SHARE;
  if (before === 'up' && score >= stay) return 'up';
  if (before === 'down' && score <= -stay) return 'down';
  return 'none';
};
