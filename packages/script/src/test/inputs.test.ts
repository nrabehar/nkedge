import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { run } from '../runtime/run';
import { diagnose, execute, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';

describe('input kinds', () => {
  it('declares a percent input with bounds, a group and a tab', () => {
    const analysis = analyze(
      `${HEADER}param risk: percent = 25 { label: "Risk", min: 0, max: 100, group: "Sizing", inline: "risk", tab: "style" }\nshow risk`,
    );
    const risk = analysis.params.find((item) => item.name === 'risk');
    expect(risk).toMatchObject({
      kind: 'percent',
      group: 'Sizing',
      inline: 'risk',
      tab: 'style',
      max: 100,
    });
  });

  it('clamps a percent input to its bounds', () => {
    const result = execute(
      `${HEADER}param risk: percent = 25 { min: 0, max: 100 }\nshow risk`,
      [1, 2],
      { params: { risk: 250 } },
    );
    expect(values(seriesOf(result.outputs, 0)).at(-1)).toBe(100);
  });

  it('keeps a valid session and falls back on a broken one', () => {
    const source = `${HEADER}param hours: session = "0930-1600"\nshow if inSession(hours) { 1 } else { 0 }`;
    const ok = execute(source, [1, 2, 3], { params: { hours: '0000-2400' } });
    expect(values(seriesOf(ok.outputs, 0))).toEqual([1, 1, 1]);
    const broken = execute(source, [1, 2, 3], {
      params: { hours: 'nonsense' },
    });
    expect(values(seriesOf(broken.outputs, 0))).toEqual([0, 0, 0]);
  });

  it('reads a session that wraps past midnight in the timezone of the symbol', () => {
    const source = `${HEADER}show if inSession("2200-0600") { 1 } else { 0 }`;
    const result = execute(source, [1, 2], {
      symbol: { timezone: 'Asia/Tokyo' },
    });
    expect(values(seriesOf(result.outputs, 0))).toEqual([0, 0]);
  });

  it('rejects a percent default that is not a number', () => {
    expect(diagnose(`${HEADER}param risk: percent = "a"\nshow risk`)).toContain(
      'error:S020',
    );
  });
});

const flags = (
  zone: string,
  at: number,
  symbolZone = 'UTC',
): (number | null)[] => {
  const analysis = analyze(
    `${HEADER}show if inSession("0930-1600", "${zone}") { 1 } else { 0 }`,
  );
  const candle = { time: at, open: 1, high: 1, low: 1, close: 1, volume: 1 };
  const result = run(analysis, [candle], {
    symbol: { timezone: symbolZone },
  });
  return values(seriesOf(result.outputs, 0));
};
const winter = Date.UTC(2026, 0, 5, 14, 30);
const summer = Date.UTC(2026, 6, 6, 13, 30);

describe('session timezones', () => {
  it('follows daylight saving in a named zone', () => {
    expect(flags('America/New_York', winter)).toEqual([1]);
    expect(flags('America/New_York', summer)).toEqual([1]);
    expect(flags('Asia/Tokyo', summer)).toEqual([0]);
  });

  it('reads fixed offsets without daylight saving', () => {
    expect(flags('UTC-5', winter)).toEqual([1]);
    expect(flags('UTC-5', summer)).toEqual([0]);
    expect(flags('UTC+5:30', Date.UTC(2026, 0, 5, 4, 0))).toEqual([1]);
    expect(flags('UTC+5:30', Date.UTC(2026, 0, 5, 14, 30))).toEqual([0]);
  });

  it('prefers the zone argument over the symbol zone', () => {
    expect(flags('America/New_York', winter, 'Asia/Tokyo')).toEqual([1]);
  });
});
