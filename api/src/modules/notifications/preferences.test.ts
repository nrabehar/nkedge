import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PREFERENCES,
  quietUntil,
  readPreferences,
  wants,
  withoutChannel,
  type QuietHours,
} from './preferences';

const CHANNEL = '01a2b325-1d0d-702d-b16d-32dc8255128e';

const night: QuietHours = {
  enabled: true,
  from: '22:00',
  to: '07:00',
  timezone: 'Europe/Paris',
  after: 'summary',
};

describe('quiet hours', () => {
  it('spans midnight in the time zone of the person', () => {
    expect(
      quietUntil(night, new Date('2026-12-27T22:30:00Z'))?.toISOString(),
    ).toBe('2026-12-28T06:00:00.000Z');
    expect(
      quietUntil(night, new Date('2026-12-28T05:59:59Z'))?.toISOString(),
    ).toBe('2026-12-28T06:00:00.000Z');
    expect(quietUntil(night, new Date('2026-12-28T06:00:00Z'))).toBeUndefined();
    expect(quietUntil(night, new Date('2026-12-27T20:59:00Z'))).toBeUndefined();
    expect(quietUntil(night, new Date('2026-12-27T21:00:00Z'))).toBeDefined();
  });

  it('ends at the right local time when the clocks change', () => {
    expect(
      quietUntil(night, new Date('2026-03-28T22:00:00Z'))?.toISOString(),
    ).toBe('2026-03-29T05:00:00.000Z');
    expect(
      quietUntil(night, new Date('2026-10-24T21:00:00Z'))?.toISOString(),
    ).toBe('2026-10-25T06:00:00.000Z');
  });

  it('covers part of a day and can be off', () => {
    const lunch = { ...night, from: '12:00', to: '14:00', timezone: 'UTC' };
    expect(quietUntil(lunch, new Date('2026-12-27T13:00:00Z'))).toBeDefined();
    expect(quietUntil(lunch, new Date('2026-12-27T15:00:00Z'))).toBeUndefined();
    expect(
      quietUntil(
        { ...night, enabled: false },
        new Date('2026-12-27T23:00:00Z'),
      ),
    ).toBeUndefined();
  });
});

describe('preferences', () => {
  it('sends every type everywhere until it is muted', () => {
    expect(wants(DEFAULT_PREFERENCES, 'signal', CHANNEL)).toBe(true);
    const muted = readPreferences({ muted: { signal: [CHANNEL, 'app'] } });
    expect(wants(muted, 'signal', CHANNEL)).toBe(false);
    expect(wants(muted, 'signal', 'app')).toBe(false);
    expect(wants(muted, 'price', CHANNEL)).toBe(true);
    expect(wants(withoutChannel(muted, CHANNEL), 'signal', CHANNEL)).toBe(true);
  });

  it('falls back to the defaults when the stored values are unreadable', () => {
    expect(readPreferences({ quiet: { enabled: 'yes' } })).toEqual(
      DEFAULT_PREFERENCES,
    );
  });
});
