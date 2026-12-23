import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { run } from '../runtime/run';
import type { Candle } from '../runtime/value';
import { seriesOf, values } from './helpers';

const START = Date.UTC(2026, 0, 1);
const candles: Candle[] = Array.from({ length: 5 }, (_, index) => ({
  time: START + index * 3_600_000,
  open: 1,
  high: 2,
  low: 0,
  close: 1,
  volume: 1,
}));

const SOURCE =
  'indicator "T"\nshow feed("https://data.example.com/rate.json", "rate")';

describe('online data', () => {
  it('asks for the address and shows nothing until it is loaded', () => {
    const result = run(analyze(SOURCE), candles);
    expect(result.feeds).toEqual(['https://data.example.com/rate.json']);
    expect(
      values(seriesOf(result.outputs, 0)).every((item) => item === null),
    ).toBe(true);
  });

  it('carries the latest row that is not after the bar', () => {
    const feeds = {
      'https://data.example.com/rate.json': [
        { time: START + 1_000, values: { rate: 10 } },
        { time: START + 2 * 3_600_000, values: { rate: 20 } },
      ],
    };
    const result = run(analyze(SOURCE), candles, { feeds });
    expect(values(seriesOf(result.outputs, 0))).toEqual([null, 10, 20, 20, 20]);
  });

  it('refuses an address that is not constant', () => {
    const analysis = analyze('indicator "T"\nshow feed(symbol.ticker, "x")');
    expect(analysis.diagnostics.some((item) => item.severity === 'error')).toBe(
      true,
    );
  });

  it('reads the chart in another shape from the rows the host gives', () => {
    const source = 'indicator "T"\nshow shaped("renko", "close")';
    const asked = run(analyze(source), candles);
    expect(asked.feeds).toEqual(['shape:renko']);
    const feeds = {
      'shape:renko': [
        { time: START, values: { close: 5 } },
        { time: START + 3 * 3_600_000, values: { close: 6 } },
      ],
    };
    const result = run(analyze(source), candles, { feeds });
    expect(values(seriesOf(result.outputs, 0))).toEqual([5, 5, 5, 6, 6]);
  });

  it('asks for a financial dataset of the chart symbol', () => {
    const source = 'indicator "T"\nshow financial("earnings", "actual")';
    const asked = run(analyze(source), candles);
    expect(asked.feeds).toEqual(['fundamental:earnings:SYMBOL']);
    const loaded = run(analyze(source), candles, {
      feeds: {
        'fundamental:earnings:SYMBOL': [
          { time: START + 3_600_000, values: { actual: 1.5 } },
        ],
      },
    });
    expect(values(seriesOf(loaded.outputs, 0))).toEqual([
      null,
      1.5,
      1.5,
      1.5,
      1.5,
    ]);
  });
});
