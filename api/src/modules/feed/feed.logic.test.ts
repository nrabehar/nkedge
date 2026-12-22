import { describe, expect, it } from 'vitest';

import { isAllowedHost, isPrivateAddress, rowsOf } from './feed.logic';

describe('feed hosts', () => {
  it('allows listed hosts and their subdomains only', () => {
    const allowed = ['example.com'];
    expect(isAllowedHost('example.com', allowed)).toBe(true);
    expect(isAllowedHost('api.example.com', allowed)).toBe(true);
    expect(isAllowedHost('badexample.com', allowed)).toBe(false);
    expect(isAllowedHost('example.com', [])).toBe(false);
  });

  it('refuses private and local addresses', () => {
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '192.168.0.5',
      '172.20.0.1',
      '169.254.169.254',
      '::1',
      'fd00::1',
      '::ffff:10.0.0.1',
    ]) {
      expect(isPrivateAddress(address)).toBe(true);
    }
    expect(isPrivateAddress('93.184.216.34')).toBe(false);
    expect(isPrivateAddress('2606:2800:220:1::1')).toBe(false);
  });
});

describe('feed rows', () => {
  it('reads times in seconds, milliseconds and ISO text, and keeps numeric fields', () => {
    const rows = rowsOf({
      data: [
        { t: '2026-01-02T00:00:00Z', rate: '2.5', note: 'x' },
        { time: 1_767_225_600, rate: 1 },
        { time: 1_767_312_000_000, rate: 3, extra: 4 },
        { rate: 9 },
      ],
    });
    expect(rows.map((row) => row.values)).toEqual([
      { rate: 1 },
      { rate: 2.5 },
      { rate: 3, extra: 4 },
    ]);
    expect(rows[0]?.time).toBe(1_767_225_600_000);
  });

  it('returns nothing for a body without a list', () => {
    expect(rowsOf({ message: 'nope' })).toEqual([]);
    expect(rowsOf(null)).toEqual([]);
  });
});
