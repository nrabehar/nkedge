import { describe, expect, it } from 'vitest';

import {
  bearerToken,
  matchSymbols,
  missingSecretFields,
  plainSecretFields,
  secretNames,
  targetRows,
  targetStatus,
  tokenMatches,
  type StatusInput,
} from './admin.logic';

const TOKEN = 'x'.repeat(32);

describe('admin token', () => {
  it('accepts only the exact token', () => {
    expect(tokenMatches(TOKEN, TOKEN)).toBe(true);
    expect(tokenMatches(`${TOKEN}y`, TOKEN)).toBe(false);
    expect(tokenMatches('y'.repeat(32), TOKEN)).toBe(false);
  });

  it('refuses everything when no token is configured or provided', () => {
    expect(tokenMatches(undefined, TOKEN)).toBe(false);
    expect(tokenMatches(TOKEN, undefined)).toBe(false);
    expect(tokenMatches('', '')).toBe(false);
  });

  it('reads a bearer header', () => {
    expect(bearerToken('Bearer abc')).toBe('abc');
    expect(bearerToken('Basic abc')).toBeUndefined();
    expect(bearerToken(undefined)).toBeUndefined();
  });
});

describe('source credentials', () => {
  it('flags credentials written in clear instead of a vault reference', () => {
    expect(
      plainSecretFields('capital', {
        apiKey: '{{secret:capital.key}}',
        identifier: 'me@example.com',
        password: '{{secret:capital.password}}',
      }),
    ).toEqual(['identifier']);
    expect(
      plainSecretFields('oanda', { token: '{{secret:oanda}} extra' }),
    ).toEqual(['token']);
  });

  it('lists the credentials a source still lacks', () => {
    expect(missingSecretFields('capital', { apiKey: '{{secret:a}}' })).toEqual([
      'identifier',
      'password',
    ]);
    expect(missingSecretFields('oanda', { token: '{{secret:t}}' })).toEqual([]);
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
    { symbol: 'EURUSD', name: 'Euro', type: 'forex', tradeable: true },
    { symbol: 'EURUSD.m', name: 'Euro mini', type: 'forex', tradeable: true },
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
