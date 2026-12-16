import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { run } from '../runtime/run';
import type { OrderSignal } from '../runtime/outputs';
import type { Candle } from '../runtime/value';
import { simulateSignals, type SimBars } from '../test/mql5-sim';
import { exportMql5 } from './mql5';

const HEADER =
  'strategy "Cross" { capital: 5000, size: 25, pyramiding: 2, fill: "nextOpen" }\n';

const expert = (source: string, header = HEADER) =>
  exportMql5(analyze(header + source));

const candles = (count: number): Candle[] => {
  let seed = 4242;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let price = 100;
  const result: Candle[] = [];
  for (let index = 0; index < count; index += 1) {
    const open = price;
    const close = open + (random() - 0.5) * 4;
    result.push({
      time: Date.UTC(2026, 0, 1) + index * 3_600_000,
      open,
      high: Math.max(open, close) + random(),
      low: Math.min(open, close) - random(),
      close,
      volume: 1000,
    });
    price = close;
  }
  return result;
};

const BARS = candles(200);

const toSim = (items: readonly Candle[]): SimBars => ({
  time: items.map((item) => item.time / 1000),
  open: items.map((item) => item.open),
  high: items.map((item) => item.high),
  low: items.map((item) => item.low),
  close: items.map((item) => item.close),
  volume: items.map((item) => item.volume),
});

describe('MQL5 Expert Advisor export', () => {
  it('builds an Expert Advisor with the trading loop', () => {
    const { code, diagnostics } = expert(
      'enter long when crossover(close, open) as "Buy" { stop: low, target: close * 1.02 }\nexit long when crossunder(close, open)',
    );
    expect(diagnostics).toEqual([]);
    expect(code).toContain('#include <Trade\\Trade.mqh>');
    expect(code).toContain('int nk_calculate(');
    expect(code).toContain('void OnTick()');
    expect(code).toContain('void OnTradeTransaction(');
    expect(code).toContain('input long NkMagic');
    expect(code).not.toContain('OnCalculate');
    expect(code).not.toContain('#property indicator');
    expect(code).toContain('nk_enter(true, "Buy", nk_units(25.0)');
    expect(code).toContain('nk_close_positions(POSITION_TYPE_BUY);');
    expect(code).toContain('>= 2) return;');
  });

  it('sizes orders from the strategy settings', () => {
    const percent = expert('enter long when close > open').code;
    expect(percent).toContain(
      'AccountInfoDouble(ACCOUNT_EQUITY) * size / 100.0 / SymbolInfoDouble(_Symbol, SYMBOL_BID)',
    );
    const units = expert(
      'enter short when close > open { size: 3 }',
      'strategy "U" { size: 1, sizing: "units" }\n',
    ).code;
    expect(units).toContain('return size;');
    expect(units).toContain('nk_enter(false, "Short", nk_units(3.0)');
    const cash = expert(
      'enter long when close > open',
      'strategy "C" { size: 1000, sizing: "cash" }\n',
    ).code;
    expect(cash).toContain(
      'return size / SymbolInfoDouble(_Symbol, SYMBOL_BID);',
    );
  });

  it('places resting orders with an expiry and cancels them', () => {
    const { code, diagnostics } = expert(
      'enter long when close > open as "Dip" { limit: low, expire: 3 }\ncancel long when close < open',
    );
    expect(diagnostics).toEqual([]);
    expect(code).toMatch(
      /nk_enter\(true, "Dip", nk_units\(25\.0\), _o\d+\[signal\], NK_NA, NK_NA, NK_NA, 3\)/,
    );
    expect(code).toContain('nk_cancel(1, "");');
    expect(code).toContain('ORDER_TIME_SPECIFIED');
  });

  it('skips what an Expert Advisor cannot show', () => {
    const { code, diagnostics } = expert(
      'show sma(close, 5) as "SMA"\nenter long when close > open',
    );
    expect(diagnostics.map((item) => item.code)).toEqual(['W102']);
    expect(code).toContain('void OnTick()');
  });

  it('warns when orders cannot be sent at the close', () => {
    const { diagnostics } = expert(
      'enter long when close > open',
      'strategy "F" { fill: "close" }\n',
    );
    expect(diagnostics.map((item) => item.code)).toEqual(['W103']);
  });

  it('refuses trailing stops, partial exits and multi-timeframe blocks', () => {
    const trailing = expert(
      'enter long when close > open { trail: 2 }',
    ).diagnostics;
    expect(trailing.map((item) => item.code)).toContain('E120');
    const partial = expert(
      'enter long when close > open\nexit long when close < open { size: 50 }',
    ).diagnostics;
    expect(partial.map((item) => item.code)).toContain('E121');
    const frames = expert(
      'let daily = on "1D" { close }\nenter long when close > daily',
    ).diagnostics;
    expect(frames.map((item) => item.code)).toContain('E101');
  });

  it('computes the same order signals as the NkScript runtime', () => {
    const source = [
      'let fast = ema(close, 5)',
      'let slow = ema(close, 12)',
      'enter long when crossover(fast, slow) as "Buy" { stop: low - 1, target: close + 3 }',
      'enter short when crossunder(fast, slow) as "Sell" { limit: high }',
    ].join('\n');
    const analysis = analyze(HEADER + source);
    const { code, diagnostics } = exportMql5(analysis);
    expect(diagnostics).toEqual([]);
    const flags = [
      ...code.matchAll(/(_o\d+)\[bar\] = .* \? 1\.0 : 0\.0;/g),
    ].map((match) => match[1] ?? '');
    expect(flags).toHaveLength(2);
    const arrays = [
      ...new Set(
        [...code.matchAll(/\b(_o\d+)\[\];/g)].map((match) => match[1] ?? ''),
      ),
    ];
    const result = simulateSignals(code, toSim(BARS), arrays);
    const outputs = run(analysis, BARS).orders;
    const expected = (title: string): number[] => {
      const signals = outputs.filter(
        (item: OrderSignal) => item.label === title,
      );
      return BARS.map((_bar, index) =>
        signals.some((item) => item.bar === index) ? 1 : 0,
      );
    };
    const buy = flags[0] ?? '';
    const sell = flags[1] ?? '';
    expect(Array.from(result[buy] ?? [])).toEqual(expected('Buy'));
    expect(Array.from(result[sell] ?? [])).toEqual(expected('Sell'));
    expect(expected('Buy').some(Boolean)).toBe(true);
    expect(expected('Sell').some(Boolean)).toBe(true);
  });
});
