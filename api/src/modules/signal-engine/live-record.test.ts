import { describe, expect, it } from 'vitest';

import { nextLiveStatus } from './live-record';
import { DEFAULT_SIGNAL_SETTINGS } from './signal-settings';

const repeat = (value: number, count: number): number[] =>
  Array.from({ length: count }, () => value);

describe('nextLiveStatus', () => {
  it('keeps the status until enough live results exist', () => {
    expect(nextLiveStatus('live', repeat(-1, 5), DEFAULT_SIGNAL_SETTINGS)).toBe(
      'live',
    );
  });

  it('suspends a track whose recent results lose money', () => {
    const results = [...repeat(1, 10), ...repeat(-1, 15)];
    expect(nextLiveStatus('live', results, DEFAULT_SIGNAL_SETTINGS)).toBe(
      'suspended',
    );
  });

  it('only resumes above the higher threshold', () => {
    const middling = [...repeat(1.2, 15), ...repeat(-1, 15)];
    expect(nextLiveStatus('suspended', middling, DEFAULT_SIGNAL_SETTINGS)).toBe(
      'suspended',
    );
    expect(nextLiveStatus('live', middling, DEFAULT_SIGNAL_SETTINGS)).toBe(
      'live',
    );
    const strong = [...repeat(2, 20), ...repeat(-1, 10)];
    expect(nextLiveStatus('suspended', strong, DEFAULT_SIGNAL_SETTINGS)).toBe(
      'live',
    );
  });

  it('only looks at the most recent window', () => {
    const results = [...repeat(-1, 100), ...repeat(1, 30)];
    expect(nextLiveStatus('suspended', results, DEFAULT_SIGNAL_SETTINGS)).toBe(
      'live',
    );
  });

  it('starts publishing a trial only after a full window of good results', () => {
    expect(
      nextLiveStatus('trial', repeat(1, 29), DEFAULT_SIGNAL_SETTINGS),
    ).toBe('trial');
    expect(
      nextLiveStatus('trial', repeat(1, 30), DEFAULT_SIGNAL_SETTINGS),
    ).toBe('live');
    expect(
      nextLiveStatus('trial', repeat(-1, 30), DEFAULT_SIGNAL_SETTINGS),
    ).toBe('trial');
  });
});
