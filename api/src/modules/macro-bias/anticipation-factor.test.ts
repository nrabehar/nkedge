import { describe, expect, it } from 'vitest';

import { anticipationAt } from './anticipation-factor';
import type { BiasSeries, UpcomingEvent } from './bias-dataset';
import { readBiasSettings } from './bias-settings';

const SETTINGS = readBiasSettings({}).anticipation;
const HOUR = 3_600_000;
const RELEASE = Date.parse('2027-01-13T13:30:00Z');
const NOVEMBER = Date.UTC(2026, 10, 1);
const DECEMBER = Date.UTC(2026, 11, 1);

const nowcast: BiasSeries = {
  key: 'cleveland-nowcast:CPI',
  subject: 'USD',
  kind: 'nowcast',
  observations: [
    {
      period: NOVEMBER,
      value: 0.2,
      firstValue: 0.2,
      availableAt: NOVEMBER,
      revisedAt: null,
    },
    {
      period: DECEMBER,
      value: 0.42,
      firstValue: 0.42,
      availableAt: RELEASE - 48 * HOUR,
      revisedAt: null,
    },
  ],
};

const cpi = (patch: Partial<UpcomingEvent> = {}): UpcomingEvent => ({
  subject: 'USD',
  title: 'CPI m/m',
  scheduledAt: RELEASE,
  consensus: 0.3,
  consensusAt: RELEASE - 72 * HOUR,
  ...patch,
});

describe('anticipation', () => {
  it('leans with the nowcast when it beats the consensus before the release', () => {
    const result = anticipationAt(
      [cpi(), cpi({ title: 'CPI MoM' })],
      [nowcast],
      RELEASE - 24 * HOUR,
      SETTINGS,
    ).get('USD');
    expect(result?.value).toBeCloseTo(Math.tanh(1.2));
    expect(result?.drivers).toHaveLength(1);
  });

  it('waits until both the nowcast and the consensus are known', () => {
    expect(
      anticipationAt([cpi()], [nowcast], RELEASE - 60 * HOUR, SETTINGS).size,
    ).toBe(0);
    expect(
      anticipationAt(
        [cpi({ consensusAt: RELEASE - 2 * HOUR })],
        [nowcast],
        RELEASE - 24 * HOUR,
        SETTINGS,
      ).size,
    ).toBe(0);
  });

  it('stops once the release is out or too far ahead', () => {
    expect(
      anticipationAt([cpi()], [nowcast], RELEASE + HOUR, SETTINGS).size,
    ).toBe(0);
    expect(
      anticipationAt(
        [cpi({ scheduledAt: RELEASE + 30 * 24 * HOUR })],
        [nowcast],
        RELEASE - 24 * HOUR,
        SETTINGS,
      ).size,
    ).toBe(0);
  });

  it('ignores releases without a matching nowcast month', () => {
    expect(
      anticipationAt(
        [cpi({ title: 'Retail Sales m/m' })],
        [nowcast],
        RELEASE - 24 * HOUR,
        SETTINGS,
      ).size,
    ).toBe(0);
  });
});
