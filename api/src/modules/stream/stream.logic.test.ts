import { describe, expect, it } from 'vitest';

import { streamingUrl } from '#/market-data/providers/streaming';
import { RefCounter, instrumentFor, nextDelay, sameSet } from './stream.logic';

describe('RefCounter', () => {
  it('reports when a key first appears and when it fully leaves', () => {
    const counter = new RefCounter();
    expect(counter.retain(['a', 'b'])).toBe(true);
    expect(counter.retain(['a'])).toBe(false);
    expect(counter.release(['a'])).toBe(false);
    expect(counter.keys().toSorted()).toEqual(['a', 'b']);
    expect(counter.release(['a', 'b'])).toBe(true);
    expect(counter.keys()).toEqual([]);
  });

  it('counts a key once per call and ignores unknown releases', () => {
    const counter = new RefCounter();
    counter.retain(['a', 'a']);
    expect(counter.release(['a'])).toBe(true);
    expect(counter.release(['zzz'])).toBe(false);
  });
});

describe('feed helpers', () => {
  it('compares sets regardless of order', () => {
    expect(sameSet(new Set(['a', 'b']), new Set(['b', 'a']))).toBe(true);
    expect(sameSet(new Set(['a']), new Set(['a', 'b']))).toBe(false);
  });

  it('doubles the retry delay up to a cap', () => {
    expect(nextDelay(1000, 30_000)).toBe(2000);
    expect(nextDelay(20_000, 30_000)).toBe(30_000);
  });

  it('finds the instrument of a quote, ignoring case', () => {
    const symbols = new Map([['EURUSD', 'id-1']]);
    expect(instrumentFor(symbols, 'EURUSD')).toBe('id-1');
    expect(instrumentFor(symbols, 'eurusd')).toBe('id-1');
    expect(instrumentFor(symbols, 'GBPUSD')).toBeUndefined();
  });
});

describe('streaming hosts', () => {
  it('derives the websocket host from the REST base url', () => {
    expect(
      streamingUrl(
        'https://api-capital.backend-capital.com',
        /(^|-)api-/,
        '$1api-streaming-',
        'wss:',
      ),
    ).toBe('wss://api-streaming-capital.backend-capital.com');
    expect(
      streamingUrl(
        'https://demo-api-capital.backend-capital.com',
        /(^|-)api-/,
        '$1api-streaming-',
        'wss:',
      ),
    ).toBe('wss://demo-api-streaming-capital.backend-capital.com');
  });

  it('derives the streaming host of OANDA', () => {
    expect(
      streamingUrl('https://api-fxpractice.oanda.com', /^api-/, 'stream-'),
    ).toBe('https://stream-fxpractice.oanda.com');
  });
});
