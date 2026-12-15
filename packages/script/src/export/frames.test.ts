import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { exportMql5 } from './mql5';
import { exportPine } from './pine';

const HEADER = 'indicator "T" { overlay: true }\n';

const pine = (source: string) => exportPine(analyze(HEADER + source));

describe('multi-timeframe export', () => {
  it('shifts confirmed values and reads them with lookahead on', () => {
    const { code, diagnostics } = pine(
      'let d = on "1D" { ema(close, 20) }\nshow d',
    );
    expect(diagnostics).toEqual([]);
    expect(code).toContain('nk_on_1() =>\n    ta.ema(close, 20)[1]');
    expect(code).toContain(
      'd = request.security(syminfo.tickerid, "1D", nk_on_1(), lookahead = barmerge.lookahead_on)',
    );
  });

  it('keeps live values unshifted and warns about history', () => {
    const { code, diagnostics } = pine(
      'let d = on "1H" live { close }\nshow d',
    );
    expect(code).toContain(
      'd = request.security(syminfo.tickerid, "60", nk_on_1())',
    );
    expect(diagnostics.map((item) => item.code)).toEqual(['W110']);
    expect(diagnostics[0]?.severity).toBe('warning');
  });

  it('shifts every member of a tuple', () => {
    const { code } = pine(
      'let (h, l) = on "4H" { (high, low) }\nshow h\nshow l',
    );
    expect(code).toContain('nk_on_1() =>\n    [high[1], low[1]]');
    expect(code).toContain(
      '[h, l] = request.security(syminfo.tickerid, "240", nk_on_1()',
    );
  });

  it('renames block variables and keeps recurrences', () => {
    const { code } = pine(
      'let x = on "1D" {\n  let a = close\n  let s = 0.0 then s.prev + a\n  s - a\n}\nshow x',
    );
    expect(code).toContain('a_nk_on_1 = close');
    expect(code).toContain(
      's_nk_on_1 = bar_index == 0 ? 0.0 : s_nk_on_1[1] + a_nk_on_1',
    );
  });

  it('translates a timeframe param at run time', () => {
    const { code } = pine(
      'param tf = "4H" { options: ["1H", "4H"] }\nshow on tf { close }',
    );
    expect(code).toContain('nk_timeframe(string value) =>');
    expect(code).toContain(
      'request.security(syminfo.tickerid, nk_timeframe(tf)',
    );
    expect(code).toContain('runtime.error(');
  });

  it('is reported as unavailable in MQL5', () => {
    const result = exportMql5(analyze(`${HEADER}show on "1D" { close }`));
    expect(result.diagnostics.map((item) => item.code)).toContain('E101');
  });
});
