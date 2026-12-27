import { setTimeout as sleep } from 'node:timers/promises';

import { describe, expect, it } from 'vitest';

import { mapLimit } from './ai-parallel';
import { race } from './ai-race';
import { AiCallError } from './ai-types';

interface FakeLane {
  id: string;
  delay: number;
  fails?: boolean;
}

const lanesOf = (lanes: FakeLane[]) => {
  const queue = [...lanes];
  const cancelled: string[] = [];
  const started: string[] = [];
  return {
    cancelled,
    started,
    next: async () => queue.shift(),
    run: (lane: FakeLane, signal: AbortSignal, reason: string) =>
      new Promise<string>((resolve, reject) => {
        started.push(`${lane.id}:${reason}`);
        const timer = setTimeout(() => {
          if (lane.fails) reject(new AiCallError('unavailable', lane.id));
          else resolve(lane.id);
        }, lane.delay);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          cancelled.push(lane.id);
          reject(new AiCallError('cancelled', lane.id));
        });
      }),
  };
};

describe('race', () => {
  it('moves to the next provider at once when one fails', async () => {
    const fake = lanesOf([
      { id: 'a', delay: 5, fails: true },
      { id: 'b', delay: 5 },
    ]);
    const win = await race({ ...fake, hedgeMs: () => 10_000 });
    expect(win.value).toBe('b');
    expect(fake.started).toEqual(['a:first', 'b:retry']);
  });

  it('starts a second provider when the first is slow and cancels the loser', async () => {
    const fake = lanesOf([
      { id: 'slow', delay: 500 },
      { id: 'quick', delay: 5 },
    ]);
    const win = await race({ ...fake, hedgeMs: () => 20 });
    expect(win.value).toBe('quick');
    expect(fake.started).toEqual(['slow:first', 'quick:hedge']);
    expect(fake.cancelled).toEqual(['slow']);
  });

  it('fails with the last error once every provider failed', async () => {
    const fake = lanesOf([
      { id: 'a', delay: 1, fails: true },
      { id: 'b', delay: 1, fails: true },
    ]);
    await expect(race({ ...fake, hedgeMs: () => 10_000 })).rejects.toThrow('b');
  });

  it('fails when no provider is available at all', async () => {
    await expect(race({ ...lanesOf([]), hedgeMs: () => 10 })).rejects.toThrow(
      'no AI provider is available',
    );
  });
});

describe('mapLimit', () => {
  it('runs items in parallel up to the limit and keeps their order', async () => {
    let running = 0;
    let peak = 0;
    const results = await mapLimit([30, 10, 20, 5], 2, async (delay) => {
      running += 1;
      peak = Math.max(peak, running);
      await sleep(delay);
      running -= 1;
      if (delay === 20) throw new Error('boom');
      return delay;
    });
    expect(peak).toBe(2);
    expect(results.map((result) => result.status)).toEqual([
      'fulfilled',
      'fulfilled',
      'rejected',
      'fulfilled',
    ]);
  });
});
