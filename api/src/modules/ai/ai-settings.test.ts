import { describe, expect, it } from 'vitest';

import {
  DEFAULT_AI_SETTINGS,
  mergeAiSettings,
  purposeSettings,
  readAiSettings,
  withoutProvider,
} from './ai-settings';

const ID = '01a2b658-63f7-761c-a254-b96e6374abf1';
const chosen = {
  ...DEFAULT_AI_SETTINGS,
  purposes: { central_bank_tone: { voters: 2, providerIds: [ID] } },
};

describe('AI settings', () => {
  it('starts from the defaults and keeps what was stored', () => {
    expect(readAiSettings(undefined)).toEqual(DEFAULT_AI_SETTINGS);
    expect(readAiSettings({ parallelCalls: 2 })).toEqual({
      ...DEFAULT_AI_SETTINGS,
      parallelCalls: 2,
    });
  });

  it('refuses limits that contradict each other', () => {
    expect(
      mergeAiSettings(DEFAULT_AI_SETTINGS, { raceMinSeconds: 30 }),
    ).toBeUndefined();
    expect(
      mergeAiSettings(DEFAULT_AI_SETTINGS, { parallelCalls: 10 }),
    ).toBeUndefined();
  });

  it('asks one model for a task without its own settings', () => {
    expect(purposeSettings(chosen, 'central_bank_tone').voters).toBe(2);
    expect(purposeSettings(chosen, 'test')).toEqual({
      voters: 1,
      providerIds: [],
    });
  });

  it('forgets a removed provider', () => {
    expect(withoutProvider(chosen, ID).central_bank_tone).toEqual({
      voters: 2,
      providerIds: [],
    });
  });
});
