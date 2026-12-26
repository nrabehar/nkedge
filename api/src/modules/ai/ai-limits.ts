import { z } from 'zod';

const limit = z.int().min(1).max(1_000_000_000).optional();

export const aiLimitsSchema = z.strictObject({
  requestsPerMinute: limit,
  tokensPerMinute: limit,
  requestsPerDay: limit,
  tokensPerDay: limit,
});

export type AiLimits = z.infer<typeof aiLimitsSchema>;

export const readAiLimits = (stored: unknown): AiLimits =>
  aiLimitsSchema.safeParse(stored ?? {}).data ?? {};

export interface AccountUsage {
  minuteRequests: number;
  minuteTokens: number;
  dayRequests: number;
  dayTokens: number;
}

export const limitReached = (
  usage: AccountUsage,
  limits: AiLimits,
  plannedTokens: number,
): boolean =>
  (limits.requestsPerMinute !== undefined &&
    usage.minuteRequests + 1 > limits.requestsPerMinute) ||
  (limits.requestsPerDay !== undefined &&
    usage.dayRequests + 1 > limits.requestsPerDay) ||
  (limits.tokensPerMinute !== undefined &&
    usage.minuteTokens + plannedTokens > limits.tokensPerMinute) ||
  (limits.tokensPerDay !== undefined &&
    usage.dayTokens + plannedTokens > limits.tokensPerDay);

export const strictestLimits = (all: readonly AiLimits[]): AiLimits => {
  const pick = (key: keyof AiLimits): number | undefined => {
    const values = all
      .map((item) => item[key])
      .filter((value): value is number => value !== undefined);
    return values.length > 0 ? Math.min(...values) : undefined;
  };
  return {
    requestsPerMinute: pick('requestsPerMinute'),
    tokensPerMinute: pick('tokensPerMinute'),
    requestsPerDay: pick('requestsPerDay'),
    tokensPerDay: pick('tokensPerDay'),
  };
};

export const estimateTokens = (text: string): number =>
  Math.ceil(text.length / 4);
