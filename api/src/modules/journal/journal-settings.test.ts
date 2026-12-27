import { describe, expect, it } from 'vitest';

import {
  DEFAULT_JOURNAL_SETTINGS,
  mergeJournalSettings,
  readJournalSettings,
} from './journal-settings';

describe('journal settings', () => {
  it('fills what was never saved with advised values', () => {
    expect(readJournalSettings({ riskPercent: 0.5 })).toEqual({
      ...DEFAULT_JOURNAL_SETTINGS,
      riskPercent: 0.5,
    });
    expect(readJournalSettings(null)).toEqual(DEFAULT_JOURNAL_SETTINGS);
  });

  it('refuses a usual risk above the maximum', () => {
    expect(
      mergeJournalSettings(DEFAULT_JOURNAL_SETTINGS, { riskPercent: 5 }),
    ).toBe('risk_above_maximum');
  });
});
