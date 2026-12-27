import { describe, expect, it } from 'vitest';

import { planDeliveries, retryDelayMs } from './delivery-plan';
import { DEFAULT_PREFERENCES, type Preferences } from './preferences';

const PHONE = '01a2b325-1d0d-702d-b16d-32dc8255128e';
const MAIL = '01a2b658-63a3-7073-b335-c554223e6634';
const now = new Date('2026-12-27T23:00:00Z');

const night: Preferences = {
  ...DEFAULT_PREFERENCES,
  quiet: { ...DEFAULT_PREFERENCES.quiet, enabled: true },
};

describe('delivery plan', () => {
  it('sends right away to every channel that is not muted', () => {
    const plan = planDeliveries(
      { type: 'signal', urgent: false },
      [PHONE, MAIL],
      { ...DEFAULT_PREFERENCES, muted: { signal: [MAIL] } },
      now,
    );
    expect(plan).toEqual([
      {
        channelId: PHONE,
        status: 'pending',
        held: false,
        nextAt: now,
        reason: null,
      },
    ]);
  });

  it('keeps ordinary messages until quiet hours end', () => {
    const [item] = planDeliveries(
      { type: 'signal', urgent: false },
      [PHONE],
      night,
      now,
    );
    expect(item).toMatchObject({
      status: 'pending',
      held: true,
      nextAt: new Date('2026-12-28T07:00:00Z'),
    });
  });

  it('drops them when the person wants nothing afterwards', () => {
    const [item] = planDeliveries(
      { type: 'signal', urgent: false },
      [PHONE],
      { ...night, quiet: { ...night.quiet, after: 'nothing' } },
      now,
    );
    expect(item).toMatchObject({ status: 'skipped', reason: 'quiet_hours' });
  });

  it('lets urgent messages through quiet hours', () => {
    const [item] = planDeliveries(
      { type: 'price', urgent: true },
      [PHONE],
      night,
      now,
    );
    expect(item).toMatchObject({ status: 'pending', held: false, nextAt: now });
  });

  it('waits longer after each failure and respects the receiver', () => {
    const settings = { firstRetrySeconds: 5 };
    expect(retryDelayMs(1, settings, 0, 0.5)).toBe(5000);
    expect(retryDelayMs(2, settings, 0, 0.5)).toBe(30_000);
    expect(retryDelayMs(9, settings, 0, 0.5)).toBe(3_600_000);
    expect(retryDelayMs(1, settings, 60_000, 0.5)).toBe(60_000);
  });
});
