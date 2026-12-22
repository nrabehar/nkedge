import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { exportPine } from './pine';

const HEADER =
  'strategy "Cross" { capital: 5000, commission: 0.1, slippage: 2, size: 25, pyramiding: 2, leverage: 2, fill: "close" }\n';

const pine = (source: string) => exportPine(analyze(HEADER + source));

describe('strategy export', () => {
  it('writes the strategy properties in the declaration', () => {
    const { code } = pine(
      'let fast = ema(close, 5)\nenter long when close > fast',
    );
    expect(code).toContain(
      'strategy("Cross", overlay=true, initial_capital=5000.0, default_qty_type=strategy.percent_of_equity, default_qty_value=25.0, pyramiding=2, margin_long=50.0, margin_short=50.0, commission_type=strategy.commission.percent, commission_value=0.1, slippage=2.0, process_orders_on_close=true)',
    );
  });

  it('declares the risk limits', () => {
    const header =
      'strategy "R" { allow: long, maxDrawdown: 25, maxDailyLoss: 4, maxDailyOrders: 6 }\n';
    const { code } = exportPine(
      analyze(header + 'enter long when close > open'),
    );
    expect(code).toContain(
      'strategy.risk.allow_entry_in(strategy.direction.long)',
    );
    expect(code).toContain(
      'strategy.risk.max_drawdown(25.0, strategy.percent_of_equity)',
    );
    expect(code).toContain(
      'strategy.risk.max_intraday_loss(4.0, strategy.percent_of_equity)',
    );
    expect(code).toContain('strategy.risk.max_intraday_filled_orders(6)');
  });

  it('turns orders into strategy calls placed once, at signal time', () => {
    const { code, diagnostics } = pine(
      [
        'let atr14 = atr(14)',
        'enter long when crossover(close, open) as "Buy" { stop: close - atr14, target: close + 2 * atr14 }',
        'enter short when crossunder(close, open) as "Sell" { size: 10 }',
        'exit long when close < open',
        'exit when high > 200',
      ].join('\n'),
    );
    expect(diagnostics).toEqual([]);
    expect(code).toContain(
      'if ta.crossover(close, open)\n    strategy.entry("Buy", strategy.long)',
    );
    expect(code).toContain(
      '    strategy.exit("Buy exit", "Buy", stop=close - atr14, limit=close + 2 * atr14)',
    );
    expect(code).toContain(
      'strategy.entry("Sell", strategy.short, qty=strategy.equity * 10.0 / 100 / close)',
    );
    expect(code).toContain(
      'if close < open and strategy.position_size > 0\n    strategy.close_all(comment="Exit long")',
    );
    expect(code).toContain(
      'if high > 200\n    strategy.close_all(comment="Exit")',
    );
  });

  it('places limit and stop entries and expires them after the requested bars', () => {
    const { code, diagnostics } = pine(
      [
        'enter long when crossover(close, open) as "Dip" { limit: close - 1, expire: 3, stop: close - 5 }',
        'enter short when crossunder(close, open) as "Break" { trigger: low, limit: low - 1 }',
        'cancel long when close < open',
        'cancel when high > 200',
      ].join('\n'),
    );
    expect(diagnostics).toEqual([]);
    expect(code).toContain(
      'var int nk_order_0 = na\nif ta.crossover(close, open)\n    strategy.entry("Dip", strategy.long, limit=close - 1)\n    nk_order_0 := bar_index',
    );
    expect(code).toContain(
      '    strategy.exit("Dip exit", "Dip", stop=close - 5)\nif not na(nk_order_0) and bar_index - nk_order_0 >= 3\n    strategy.cancel("Dip")\n    nk_order_0 := na',
    );
    expect(code).toContain(
      'strategy.entry("Break", strategy.short, limit=low - 1, stop=low)',
    );
    expect(code).toContain(
      'if not na(nk_order_1) and bar_index - nk_order_1 >= 1\n    strategy.cancel("Break")',
    );
    expect(code).toContain(
      'if close < open\n    strategy.cancel("Dip")\nif high > 200\n    strategy.cancel("Dip")\n    strategy.cancel("Break")',
    );
  });

  it('leaves market entries without expiry tracking', () => {
    const { code } = pine('enter long when close > open');
    expect(code).not.toContain('nk_order');
    expect(code).not.toContain('strategy.cancel');
  });

  it('reports what Pine cannot express', () => {
    const trailing = pine('enter long when close > open { trail: 2 }');
    expect(trailing.diagnostics.map((item) => item.code)).toEqual(['E120']);
    const partial = pine(
      'enter long when close > open\nexit long when close < open { size: 50 }',
    );
    expect(partial.diagnostics.map((item) => item.code)).toEqual(['E121']);
  });
});
