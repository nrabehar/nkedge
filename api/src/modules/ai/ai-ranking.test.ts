import { describe, expect, it } from 'vitest';

import {
  DEFAULT_STATS,
  diverseOrder,
  headroom,
  hedgeDelayMs,
  rankCandidates,
  slotsFor,
  type Candidate,
} from './ai-ranking';
import { DEFAULT_AI_SETTINGS as SETTINGS } from './ai-settings';

const NOW = Date.parse('2026-12-27T00:00:00Z');
const FRESH = {
  minuteRequests: 0,
  minuteTokens: 0,
  dayRequests: 0,
  dayTokens: 0,
};

const candidate = (id: string, patch: Partial<Candidate> = {}): Candidate => ({
  id,
  account: id,
  cooldownUntil: null,
  limits: {},
  usage: FRESH,
  stats: DEFAULT_STATS,
  ...patch,
});

const ids = (list: readonly Candidate[]) => list.map((item) => item.id);

describe('provider ranking', () => {
  it('drops providers that are cooling down or out of quota', () => {
    const ranked = rankCandidates(
      [
        candidate('cool', { cooldownUntil: new Date(NOW + 1000) }),
        candidate('spent', {
          limits: { requestsPerDay: 10 },
          usage: { ...FRESH, dayRequests: 10 },
        }),
        candidate('ok'),
      ],
      100,
      NOW,
      SETTINGS,
    );
    expect(ids(ranked)).toEqual(['ok']);
  });

  it('prefers the faster, more reliable and less busy provider', () => {
    const slow = candidate('slow', {
      stats: { ...DEFAULT_STATS, latencyMs: 9000 },
    });
    const flaky = candidate('flaky', {
      stats: { ...DEFAULT_STATS, reliability: 0.3 },
    });
    const busy = candidate('busy', {
      stats: { ...DEFAULT_STATS, inFlight: 3 },
    });
    const best = candidate('best');
    expect(
      ids(rankCandidates([slow, flaky, busy, best], 100, NOW, SETTINGS))[0],
    ).toBe('best');
  });

  it('keeps a full provider in the list so a slot can free up', () => {
    const full = candidate('full', {
      limits: { requestsPerMinute: 6 },
      stats: { ...DEFAULT_STATS, inFlight: 1 },
    });
    expect(ids(rankCandidates([full], 100, NOW, SETTINGS))).toEqual(['full']);
  });

  it('measures the quota left as the tightest window', () => {
    expect(headroom(FRESH, {})).toBe(1);
    expect(
      headroom(
        { ...FRESH, minuteRequests: 15, dayRequests: 200 },
        { requestsPerMinute: 30, requestsPerDay: 250 },
      ),
    ).toBeCloseTo(0.2);
  });

  it('derives parallel slots from the per minute quota', () => {
    expect(slotsFor({}, SETTINGS)).toBe(4);
    expect(slotsFor({ requestsPerMinute: 5 }, SETTINGS)).toBe(1);
    expect(slotsFor({ requestsPerMinute: 30 }, SETTINGS)).toBe(5);
    expect(slotsFor({ requestsPerMinute: 1000 }, SETTINGS)).toBe(6);
  });

  it('hedges after twice the usual latency within bounds', () => {
    expect(hedgeDelayMs({ ...DEFAULT_STATS, latencyMs: 100 }, SETTINGS)).toBe(
      1500,
    );
    expect(hedgeDelayMs({ ...DEFAULT_STATS, latencyMs: 3000 }, SETTINGS)).toBe(
      6000,
    );
    expect(
      hedgeDelayMs({ ...DEFAULT_STATS, latencyMs: 60_000 }, SETTINGS),
    ).toBe(20_000);
  });

  it('puts one provider per account first so voters stay independent', () => {
    const order = diverseOrder([
      { id: 'a1', account: 'a' },
      { id: 'a2', account: 'a' },
      { id: 'b1', account: 'b' },
    ]);
    expect(order.map((item) => item.id)).toEqual(['a1', 'b1', 'a2']);
  });
});
