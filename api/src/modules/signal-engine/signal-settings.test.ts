import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SIGNAL_SETTINGS,
  mergeSignalSettings,
  readSignalSettings,
  signalSettingsPatchSchema,
} from './signal-settings';

describe('signal settings', () => {
  it('falls back to defaults for missing or broken values', () => {
    expect(readSignalSettings(null)).toEqual(DEFAULT_SIGNAL_SETTINGS);
    expect(readSignalSettings({ folds: 1 })).toEqual(DEFAULT_SIGNAL_SETTINGS);
    expect(readSignalSettings({ folds: 6, legacy: true }).folds).toBe(6);
  });

  it('accepts partial patches without filling defaults', () => {
    expect(signalSettingsPatchSchema.parse({ folds: 5 })).toEqual({ folds: 5 });
    expect(signalSettingsPatchSchema.safeParse({ unknown: 1 }).success).toBe(
      false,
    );
  });

  it('refuses contradicting thresholds', () => {
    expect(
      mergeSignalSettings(DEFAULT_SIGNAL_SETTINGS, {
        resumeAboveProfitFactor: 0.5,
      }),
    ).toBe('resume_below_suspend');
    expect(
      mergeSignalSettings(DEFAULT_SIGNAL_SETTINGS, { liveMinTrades: 50 }),
    ).toBe('live_min_trades_above_window');
    expect(mergeSignalSettings(DEFAULT_SIGNAL_SETTINGS, { folds: 3 })).toEqual({
      ...DEFAULT_SIGNAL_SETTINGS,
      folds: 3,
    });
  });
});
