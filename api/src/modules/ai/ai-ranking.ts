import { limitReached, type AccountUsage, type AiLimits } from './ai-limits';
import type { AiSettings } from './ai-settings';

export interface ProviderStats {
  latencyMs: number;
  reliability: number;
  agreement: number;
  inFlight: number;
}

export const DEFAULT_STATS: ProviderStats = {
  latencyMs: 2000,
  reliability: 0.9,
  agreement: 0.8,
  inFlight: 0,
};

export interface Candidate {
  id: string;
  account: string;
  cooldownUntil: Date | null;
  limits: AiLimits;
  usage: AccountUsage;
  stats: ProviderStats;
}

const MIN_SLOTS = 1;
const REQUESTS_PER_SLOT = 6;
const MIN_LOAD = 0.05;

const share = (used: number, limit: number | undefined): number =>
  limit === undefined ? 1 : Math.max(0, 1 - used / limit);

export const headroom = (usage: AccountUsage, limits: AiLimits): number =>
  Math.min(
    share(usage.minuteRequests, limits.requestsPerMinute),
    share(usage.minuteTokens, limits.tokensPerMinute),
    share(usage.dayRequests, limits.requestsPerDay),
    share(usage.dayTokens, limits.tokensPerDay),
  );

export type SlotSettings = Pick<
  AiSettings,
  'parallelCalls' | 'maxParallelCalls'
>;

export const slotsFor = (limits: AiLimits, settings: SlotSettings): number =>
  limits.requestsPerMinute === undefined
    ? settings.parallelCalls
    : Math.min(
        settings.maxParallelCalls,
        Math.max(
          MIN_SLOTS,
          Math.floor(limits.requestsPerMinute / REQUESTS_PER_SLOT),
        ),
      );

const providerScore = (
  candidate: Candidate,
  plannedTokens: number,
  now: number,
  settings: SlotSettings,
): number => {
  if (candidate.cooldownUntil && candidate.cooldownUntil.getTime() > now)
    return 0;
  if (limitReached(candidate.usage, candidate.limits, plannedTokens)) return 0;
  const slots = slotsFor(candidate.limits, settings);
  const { latencyMs, reliability, agreement, inFlight } = candidate.stats;
  const room = Math.sqrt(headroom(candidate.usage, candidate.limits));
  const speed = 1 / (1 + latencyMs / 5000);
  const quality = 0.5 + 0.5 * agreement;
  const load = Math.max(MIN_LOAD, 1 - inFlight / slots);
  return room * reliability * speed * quality * load;
};

export const rankCandidates = <T extends Candidate>(
  candidates: readonly T[],
  plannedTokens: number,
  now: number,
  settings: SlotSettings,
): T[] =>
  candidates
    .map((candidate) => ({
      candidate,
      score: providerScore(candidate, plannedTokens, now, settings),
    }))
    .filter((entry) => entry.score > 0)
    .toSorted((a, b) => b.score - a.score)
    .map((entry) => entry.candidate);

export const hedgeDelayMs = (
  stats: ProviderStats,
  settings: Pick<AiSettings, 'raceMinSeconds' | 'raceMaxSeconds'>,
): number =>
  Math.min(
    settings.raceMaxSeconds * 1000,
    Math.max(settings.raceMinSeconds * 1000, stats.latencyMs * 2),
  );

export const diverseOrder = <T extends { account: string }>(
  ranked: readonly T[],
): T[] => {
  const seen = new Set<string>();
  const first: T[] = [];
  const rest: T[] = [];
  for (const item of ranked) {
    if (seen.has(item.account)) rest.push(item);
    else {
      seen.add(item.account);
      first.push(item);
    }
  }
  return [...first, ...rest];
};
