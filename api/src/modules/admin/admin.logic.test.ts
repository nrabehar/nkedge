import { describe, expect, it } from 'vitest';

import { resolutionSeconds, type ProviderDescriptor } from '#/market-data';

import {
  asConfig,
  summarizeCoverage,
  targetChanges,
  matchSymbols,
  targetRows,
  liveStatus,
  targetStatus,
  unsupportedResolutions,
  type StatusInput,
} from './admin.logic';
import {
  fieldProblem,
  missingFields,
  plainSecretFields,
  secretNames,
  unknownFields,
} from '@common/config-fields';

const field = (key: string, secret: boolean, required = true) => ({
  key,
  label: key,
  secret,
  required,
});

const multi: ProviderDescriptor = {
  type: 'multi',
  label: 'Multi',
  fields: [
    field('apiKey', true),
    field('identifier', true),
    field('note', false, false),
  ],
  resolutions: [
    { code: 'M1', native: 'a' },
    { code: 'H2', native: 'b' },
  ],
  quotes: false,
};

const single: ProviderDescriptor = {
  ...multi,
  fields: [field('token', true)],
};

describe('source credentials', () => {
  it('flags credentials written in clear instead of a vault reference', () => {
    expect(
      plainSecretFields(multi, {
        apiKey: '{{secret:capital.key}}',
        identifier: 'me@example.com',
        note: 'free text',
      }),
    ).toEqual(['identifier']);
    expect(
      plainSecretFields(single, { token: '{{secret:oanda}} extra' }),
    ).toEqual(['token']);
  });

  it('lists the required fields a source still lacks', () => {
    expect(missingFields(multi, { apiKey: '{{secret:a}}' })).toEqual([
      'identifier',
    ]);
    expect(missingFields(single, { token: '{{secret:t}}' })).toEqual([]);
  });

  it('flags fields the provider does not declare', () => {
    expect(unknownFields(single, { token: 'x', extra: 'y' })).toEqual([
      'extra',
    ]);
  });

  it('reports the first configuration problem in order', () => {
    expect(fieldProblem(single, { token: 'plain', extra: 'y' })).toEqual({
      code: 'unknown_fields',
      fields: ['extra'],
    });
    expect(fieldProblem(multi, {})).toEqual({
      code: 'missing_credentials',
      fields: ['apiKey', 'identifier'],
    });
    expect(fieldProblem(single, { token: 'plain' })).toEqual({
      code: 'credentials_must_use_vault',
      fields: ['token'],
    });
    expect(fieldProblem(single, { token: '{{secret:t}}' })).toBeUndefined();
  });

  it('flags resolutions the provider cannot serve', () => {
    expect(unsupportedResolutions(multi, ['M1', 'H2', 'D1'])).toEqual(['D1']);
  });

  it('accepts the tick and second series a quoting provider can feed live', () => {
    expect(unsupportedResolutions(multi, ['T1', 'S1'])).toEqual(['T1', 'S1']);
    expect(
      unsupportedResolutions({ ...multi, quotes: true }, ['T1', 'S1', 'M1']),
    ).toEqual([]);
  });

  it('finds every secret a configuration refers to', () => {
    expect(
      secretNames({
        a: '{{secret:one}}',
        nested: ['{{secret:two}}', { b: 'x {{secret:one}}' }],
      }),
    ).toEqual(['one', 'two']);
    expect(secretNames({ a: 'plain' })).toEqual([]);
  });
});

describe('matchSymbols', () => {
  const remote = [
    { symbol: 'EURUSD', name: 'Euro', type: 'forex', status: 'open' as const },
    {
      symbol: 'EURUSD.m',
      name: 'Euro mini',
      type: 'forex',
      status: 'open' as const,
    },
  ];

  it('matches symbols exactly, ignoring case, and reports the unknown ones', () => {
    const result = matchSymbols(['eurusd', 'GBPUSD', 'EURUSD'], remote);
    expect(result.found.map((item) => item.symbol)).toEqual(['EURUSD']);
    expect(result.missing).toEqual(['GBPUSD']);
  });
});

describe('targetRows', () => {
  it('builds one row per instrument and resolution without duplicates', () => {
    const since = new Date(0);
    const rows = targetRows(['a', 'b', 'a'], ['M1', 'H1', 'M1'], since);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({ instrumentId: 'a', resolution: 'M1', since });
  });
});

describe('liveStatus', () => {
  const at = new Date(1_000_000);

  it('waits for the first recorded tick, then reports the recording', () => {
    const base = { enabled: true, sourceEnabled: true, storedFrom: null };
    expect(liveStatus({ ...base, storedTo: null }, 2_000_000).state).toBe(
      'pending',
    );
    expect(liveStatus({ ...base, storedTo: at }, 1_005_000)).toMatchObject({
      state: 'ok',
      coveredTo: at,
      lagSeconds: 5,
    });
  });

  it('shows a stopped source as disabled', () => {
    expect(
      liveStatus(
        { enabled: true, sourceEnabled: false, storedFrom: at, storedTo: at },
        1_000_000,
      ).state,
    ).toBe('disabled');
  });
});

describe('targetStatus', () => {
  const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
  const CYCLE = 60_000;
  const since = new Date(NOW - 86_400_000);
  const input = (patch: Partial<StatusInput> = {}): StatusInput => ({
    enabled: true,
    sourceEnabled: true,
    resolution: 'M1',
    since,
    coverage: {
      intervals: 1,
      firstFrom: since,
      lastTo: new Date(NOW - 60_000),
    },
    ...patch,
  });

  it('is ok when the history is complete and up to date', () => {
    expect(targetStatus(input(), NOW, CYCLE)).toMatchObject({
      state: 'ok',
      lagSeconds: 0,
    });
  });

  it('is pending before anything was collected', () => {
    expect(targetStatus(input({ coverage: undefined }), NOW, CYCLE).state).toBe(
      'pending',
    );
  });

  it('is disabled when the target or its source is disabled', () => {
    expect(targetStatus(input({ enabled: false }), NOW, CYCLE).state).toBe(
      'disabled',
    );
    expect(
      targetStatus(input({ sourceEnabled: false }), NOW, CYCLE).state,
    ).toBe('disabled');
  });

  it('is backfilling while there are holes or the start is not reached', () => {
    const holes = {
      intervals: 2,
      firstFrom: since,
      lastTo: new Date(NOW - 60_000),
    };
    expect(targetStatus(input({ coverage: holes }), NOW, CYCLE).state).toBe(
      'backfilling',
    );
    const late = {
      intervals: 1,
      firstFrom: new Date(NOW - 3_600_000),
      lastTo: new Date(NOW - 60_000),
    };
    expect(targetStatus(input({ coverage: late }), NOW, CYCLE).state).toBe(
      'backfilling',
    );
  });

  it('is lagging when the collector falls behind by several candles', () => {
    const behind = {
      intervals: 1,
      firstFrom: since,
      lastTo: new Date(NOW - 10 * 60_000),
    };
    expect(targetStatus(input({ coverage: behind }), NOW, CYCLE)).toMatchObject(
      {
        state: 'lagging',
        lagSeconds: 540,
      },
    );
  });
});

describe('resolution codes', () => {
  it('derives the duration from any well-formed code', () => {
    expect(resolutionSeconds('M1')).toBe(60);
    expect(resolutionSeconds('H8')).toBe(28_800);
    expect(resolutionSeconds('S5')).toBe(5);
    expect(resolutionSeconds('W2')).toBe(1_209_600);
  });

  it('rejects malformed codes', () => {
    expect(resolutionSeconds('X1')).toBeUndefined();
    expect(resolutionSeconds('M0')).toBeUndefined();
    expect(resolutionSeconds('1M')).toBeUndefined();
    expect(resolutionSeconds('')).toBeUndefined();
  });
});

describe('targetChanges', () => {
  it('keeps only the fields that were sent', () => {
    expect(targetChanges({ enabled: false })).toEqual({ enabled: false });
  });

  it('passes a new start date through', () => {
    const since = new Date('2026-01-01T00:00:00Z');
    expect(targetChanges({ since })).toEqual({ since });
  });
});

describe('summarizeCoverage', () => {
  it('merges the intervals of one series into its widest span', () => {
    const summaries = summarizeCoverage([
      {
        instrumentId: 'a',
        resolution: 'M1',
        fromAt: new Date('2026-01-02'),
        toAt: new Date('2026-01-03'),
      },
      {
        instrumentId: 'a',
        resolution: 'M1',
        fromAt: new Date('2026-01-01'),
        toAt: new Date('2026-01-02'),
      },
      {
        instrumentId: 'a',
        resolution: 'H1',
        fromAt: new Date('2026-01-05'),
        toAt: new Date('2026-01-06'),
      },
    ]);
    expect(summaries.get('a:M1')).toEqual({
      intervals: 2,
      firstFrom: new Date('2026-01-01'),
      lastTo: new Date('2026-01-03'),
    });
    expect(summaries.get('a:H1')?.intervals).toBe(1);
  });
});

describe('asConfig', () => {
  it('turns a stored object into text values', () => {
    expect(asConfig({ url: 'https://x', retries: 3 })).toEqual({
      url: 'https://x',
      retries: '3',
    });
  });

  it('ignores anything that is not a plain object', () => {
    expect(asConfig(null)).toEqual({});
    expect(asConfig(['a'])).toEqual({});
  });
});
