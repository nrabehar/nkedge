import { describe, expect, it } from 'vitest';

import { judgeSignal, readFundamentalPolicy } from './fundamental-gate';

const policy = (patch: object) => readFundamentalPolicy(patch);
const bullish = {
  score: 0.5,
  computedAt: '2026-12-27T00:00:00.000Z',
  blackout: null,
};

describe('fundamental gate', () => {
  it('stays silent when the model ignores fundamentals', () => {
    expect(judgeSignal('long', bullish, policy({}))).toBeNull();
  });

  it('only annotates in display mode', () => {
    const verdict = judgeSignal('short', bullish, policy({ mode: 'display' }));
    expect(verdict).toMatchObject({
      alignment: 'against',
      blocked: false,
      sizeFactor: null,
    });
  });

  it('blocks signals against a strong bias in filter mode', () => {
    expect(
      judgeSignal('short', bullish, policy({ mode: 'filter' })),
    ).toMatchObject({
      blocked: true,
      reason: 'against_bias',
    });
    expect(
      judgeSignal('long', bullish, policy({ mode: 'filter' }))?.blocked,
    ).toBe(false);
  });

  it('sizes positions with the bias in weight mode', () => {
    const p = policy({ mode: 'weight', strength: 0.5 });
    expect(judgeSignal('long', bullish, p)?.sizeFactor).toBe(1.25);
    expect(judgeSignal('short', bullish, p)?.sizeFactor).toBe(0.75);
    expect(
      judgeSignal(
        'short',
        { ...bullish, score: -1 },
        policy({ mode: 'weight', strength: 1, maxSize: 1.5 }),
      )?.sizeFactor,
    ).toBe(1.5);
  });

  it('blocks entries during a release blackout unless disabled', () => {
    const reading = {
      ...bullish,
      blackout: { title: 'CPI', until: '2026-12-27T13:40:00.000Z' },
    };
    expect(
      judgeSignal('long', reading, policy({ mode: 'weight' })),
    ).toMatchObject({ blocked: true, reason: 'blackout' });
    expect(
      judgeSignal('long', reading, policy({ mode: 'weight', blackout: false }))
        ?.blocked,
    ).toBe(false);
    expect(
      judgeSignal('long', reading, policy({ mode: 'display' }))?.blocked,
    ).toBe(false);
  });

  it('treats instruments without a bias as neutral', () => {
    expect(
      judgeSignal('short', undefined, policy({ mode: 'filter' })),
    ).toMatchObject({ alignment: 'neutral', blocked: false });
  });

  it('falls back to off for broken stored policies', () => {
    expect(readFundamentalPolicy({ mode: 'loud' }).mode).toBe('off');
    expect(readFundamentalPolicy({ minSize: 0.9, maxSize: 1 }).mode).toBe(
      'off',
    );
  });
});
