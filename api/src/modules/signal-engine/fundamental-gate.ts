import { z } from 'zod';

import type { SignalSide } from './replay';

const FUNDAMENTAL_MODES = ['off', 'display', 'filter', 'weight'] as const;

export const fundamentalPolicySchema = z.object({
  mode: z.enum(FUNDAMENTAL_MODES).default('off'),
  minBias: z.number().min(0).max(1).default(0.2),
  blackout: z.boolean().default(true),
  strength: z.number().min(0).max(1).default(0.5),
  minSize: z.number().min(0).max(1).default(0.25),
  maxSize: z.number().min(1).max(3).default(1.5),
});

export type FundamentalPolicy = z.infer<typeof fundamentalPolicySchema>;

const DEFAULT_POLICY = fundamentalPolicySchema.parse({});

export const readFundamentalPolicy = (stored: unknown): FundamentalPolicy => {
  const parsed = fundamentalPolicySchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : DEFAULT_POLICY;
};

export interface BiasReading {
  score: number;
  computedAt: string | null;
  blackout: { title: string; until: string } | null;
  factors?: Readonly<Record<string, number>>;
}

const verdictSchema = z.object({
  mode: z.enum(FUNDAMENTAL_MODES),
  score: z.number(),
  alignment: z.enum(['aligned', 'against', 'neutral']),
  blocked: z.boolean(),
  reason: z.enum(['blackout', 'against_bias']).nullable(),
  sizeFactor: z.number().nullable(),
  blackout: z.object({ title: z.string(), until: z.string() }).nullable(),
  computedAt: z.string().nullable(),
  factors: z.record(z.string(), z.number()).default({}),
});

export type FundamentalVerdict = z.infer<typeof verdictSchema>;

export const readFundamentalVerdict = (
  stored: unknown,
): FundamentalVerdict | null => verdictSchema.safeParse(stored).data ?? null;

const NEUTRAL: BiasReading = { score: 0, computedAt: null, blackout: null };

const round = (value: number): number => Math.round(value * 100) / 100;

const reasonOf = (
  policy: FundamentalPolicy,
  reading: BiasReading,
  alignment: FundamentalVerdict['alignment'],
): FundamentalVerdict['reason'] => {
  const gating = policy.mode === 'filter' || policy.mode === 'weight';
  if (gating && policy.blackout && reading.blackout) return 'blackout';
  if (policy.mode === 'filter' && alignment === 'against')
    return 'against_bias';
  return null;
};

export const judgeSignal = (
  side: SignalSide,
  found: BiasReading | undefined,
  policy: FundamentalPolicy,
): FundamentalVerdict | null => {
  if (policy.mode === 'off') return null;
  const reading = found ?? NEUTRAL;
  const directional = side === 'long' ? reading.score : -reading.score;
  const alignment =
    directional >= policy.minBias && policy.minBias > 0
      ? 'aligned'
      : directional <= -policy.minBias && policy.minBias > 0
        ? 'against'
        : 'neutral';
  const reason = reasonOf(policy, reading, alignment);
  return {
    mode: policy.mode,
    score: round(reading.score),
    alignment,
    blocked: reason !== null,
    reason,
    sizeFactor:
      policy.mode === 'weight'
        ? round(
            Math.min(
              policy.maxSize,
              Math.max(policy.minSize, 1 + policy.strength * directional),
            ),
          )
        : null,
    blackout: reading.blackout,
    computedAt: reading.computedAt,
    factors: Object.fromEntries(
      Object.entries(reading.factors ?? {}).map(([factor, value]) => [
        factor,
        round(value),
      ]),
    ),
  };
};
