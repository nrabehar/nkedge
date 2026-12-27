import { describe, expect, it } from 'vitest';

import type { MacroSettings } from '#/macro-data';
import { retentionCutoffs } from './retention-plan';

const settings: MacroSettings = {
  lookbackDays: 3,
  lookaheadDays: 14,
  backfillChunksPerRun: 3,
  backfillPauseSeconds: 5,
  burstImportance: 3,
  burstBeforeSeconds: 30,
  burstAfterSeconds: 900,
  burstEverySeconds: 5,
  seriesOverlapDays: 10,
  maxBackoffMinutes: 60,
  eventsRetentionDays: null,
  observationsRetentionDays: 400,
  documentsRetentionDays: null,
  documentBodyDays: 180,
  aiCallsRetentionDays: 90,
  installedDefaults: [],
  installedPresets: [],
};

describe('retentionCutoffs', () => {
  it('keeps everything that has no retention and cuts the rest by age', () => {
    const now = new Date('2026-12-27T00:00:00Z');
    const cutoffs = retentionCutoffs(settings, now);
    expect(cutoffs.events).toBeNull();
    expect(cutoffs.documents).toBeNull();
    expect(cutoffs.observations?.toISOString()).toBe(
      '2025-11-22T00:00:00.000Z',
    );
    expect(cutoffs.documentBodies.toISOString()).toBe(
      '2026-06-30T00:00:00.000Z',
    );
    expect(cutoffs.aiCalls.toISOString()).toBe('2026-09-28T00:00:00.000Z');
  });
});
