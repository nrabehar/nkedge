import type { Analysis } from '../semantic/symbols';
import { failedExport, quote, type ExportResult } from './emit';
import {
  EXPERT_INCLUDE,
  expertHelpers,
  expertInit,
  expertInputs,
  expertState,
  expertTick,
  magicNumber,
} from './mql5-expert';
import { orderedHelpers, SOURCE_ENUM } from './mql5-prelude';
import { Mql5DrawEmitter } from './mql5-draw';

class Mql5Emitter extends Mql5DrawEmitter {
  run(): ExportResult {
    const { script, program } = this.analysis;
    if (
      script.kind !== 'indicator' &&
      script.kind !== 'tool' &&
      script.kind !== 'strategy'
    ) {
      this.fail(
        'E001',
        `A ${script.kind} script has no MQL5 indicator equivalent`,
        program.header?.span ?? program.span,
      );
      return { code: '', diagnostics: this.diagnostics };
    }
    if (this.expert && this.analysis.script.strategy?.fill === 'close') {
      this.warn(
        'W103',
        'An Expert Advisor sends its orders when the next bar opens, not at the close of the signal bar',
        program.header?.span ?? program.span,
      );
    }
    for (const statement of program.body) this.emitTopLevel(statement);
    this.flush();
    return {
      code: this.assemble(),
      diagnostics: this.diagnostics,
    };
  }

  protected assembleExpert(): string {
    const { script } = this.analysis;
    const settings = this.analysis.script.strategy;
    const lines: string[] = [
      `#property description ${quote(script.title)}`,
      EXPERT_INCLUDE,
      '',
    ];
    if (this.sourceEnumUsed) lines.push(SOURCE_ENUM, '');
    const helpers = orderedHelpers(this.used);
    if (helpers.length > 0) lines.push(helpers.join('\n\n'), '');
    lines.push(...this.inputs, ...expertInputs(magicNumber(script.title)), '');
    const arrays = [...this.arrays];
    if (this.trueRangeUsed) arrays.push({ name: '_tr', type: 'double' });
    for (const array of arrays) lines.push(`${array.type} ${array.name}[];`);
    lines.push(...this.globals, ...expertState(), '');
    if (settings) lines.push(expertHelpers(settings), '');
    lines.push(...expertInit(), '');
    lines.push(...this.calculateFunction('nk_calculate'), '');
    lines.push('void nk_orders(const int signal)', '{');
    for (const order of this.orders) lines.push(`    ${order}`);
    lines.push('}', '', ...expertTick());
    return `${lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd()}\n`;
  }

  protected assemble(): string {
    if (this.expert) return this.assembleExpert();
    const { script } = this.analysis;
    const lines: string[] = [
      `#property indicator_${script.overlay ? 'chart' : 'separate'}_window`,
      `#property indicator_buffers ${String(this.bufferCount)}`,
      `#property indicator_plots ${String(this.plots.length)}`,
      `#property description ${quote(script.title)}`,
      '',
    ];
    if (this.sourceEnumUsed) lines.push(SOURCE_ENUM, '');
    const helpers = orderedHelpers(this.used);
    if (helpers.length > 0) lines.push(helpers.join('\n\n'), '');
    if (this.inputs.length > 0) lines.push(...this.inputs, '');
    for (let index = 0; index < this.bufferCount; index += 1) {
      lines.push(`double _b${String(index)}[];`);
    }
    const arrays = [...this.arrays];
    if (this.trueRangeUsed) arrays.push({ name: '_tr', type: 'double' });
    for (const array of arrays) lines.push(`${array.type} ${array.name}[];`);
    lines.push(...this.globals, '');
    lines.push(...this.initFunction(), '');
    lines.push(...this.calculateFunction());
    if (this.drawsUsed) {
      lines.push(
        '',
        'void OnDeinit(const int reason)',
        '{',
        '    ObjectsDeleteAll(0, MQLInfoString(MQL_PROGRAM_NAME) + "_d");',
        '}',
      );
    }
    return `${lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd()}\n`;
  }

  protected initFunction(): string[] {
    const { script } = this.analysis;
    const lines = ['int OnInit()', '{'];
    const add = (text: string): void => {
      lines.push(`    ${text}`);
    };
    let buffer = 0;
    this.plots.forEach((plot, index) => {
      const p = String(index);
      plot.buffers.forEach((name) => {
        add(`SetIndexBuffer(${String(buffer)}, ${name}, INDICATOR_DATA);`);
        buffer += 1;
      });
      if (plot.colorBuffer) {
        add(
          `SetIndexBuffer(${String(buffer)}, ${plot.colorBuffer}, INDICATOR_COLOR_INDEX);`,
        );
        buffer += 1;
        add(
          `PlotIndexSetInteger(${p}, PLOT_COLOR_INDEXES, ${String(plot.colors.length)});`,
        );
      }
      add(`PlotIndexSetInteger(${p}, PLOT_DRAW_TYPE, ${plot.draw});`);
      add(`PlotIndexSetString(${p}, PLOT_LABEL, ${quote(plot.label)});`);
      add(`PlotIndexSetDouble(${p}, PLOT_EMPTY_VALUE, EMPTY_VALUE);`);
      plot.colors.forEach((color, slot) => {
        add(
          `PlotIndexSetInteger(${p}, PLOT_LINE_COLOR, ${String(slot)}, ${color});`,
        );
      });
      if (plot.width) {
        add(`PlotIndexSetInteger(${p}, PLOT_LINE_WIDTH, ${plot.width});`);
      }
      if (plot.style) {
        add(`PlotIndexSetInteger(${p}, PLOT_LINE_STYLE, ${plot.style});`);
      }
      if (plot.arrow !== undefined) {
        add(`PlotIndexSetInteger(${p}, PLOT_ARROW, ${String(plot.arrow)});`);
      }
      if (plot.arrowShift !== undefined) {
        add(
          `PlotIndexSetInteger(${p}, PLOT_ARROW_SHIFT, ${String(plot.arrowShift)});`,
        );
      }
      if (plot.shift) {
        add(`PlotIndexSetInteger(${p}, PLOT_SHIFT, ${plot.shift});`);
      }
    });
    if (this.levels.length > 0) {
      add(
        `IndicatorSetInteger(INDICATOR_LEVELS, ${String(this.levels.length)});`,
      );
    }
    this.levels.forEach((level, index) => {
      const l = String(index);
      add(`IndicatorSetDouble(INDICATOR_LEVELVALUE, ${l}, ${level.value});`);
      add(
        `IndicatorSetString(INDICATOR_LEVELTEXT, ${l}, ${quote(level.label)});`,
      );
      add(`IndicatorSetInteger(INDICATOR_LEVELSTYLE, ${l}, ${level.style});`);
      if (level.color) {
        add(`IndicatorSetInteger(INDICATOR_LEVELCOLOR, ${l}, ${level.color});`);
      }
      if (level.width) {
        add(`IndicatorSetInteger(INDICATOR_LEVELWIDTH, ${l}, ${level.width});`);
      }
    });
    add(
      `IndicatorSetString(INDICATOR_SHORTNAME, ${quote(script.short === '' ? script.title : script.short)});`,
    );
    add(
      `IndicatorSetInteger(INDICATOR_DIGITS, ${script.precision === undefined ? '_Digits' : String(script.precision)});`,
    );
    add('return INIT_SUCCEEDED;');
    lines.push('}');
    return lines;
  }

  protected calculateFunction(name = 'OnCalculate'): string[] {
    const lines = [
      `int ${name}(const int rates_total, const int prev_calculated, const datetime &time[], const double &open[], const double &high[], const double &low[], const double &close[], const long &tick_volume[], const long &volume[], const int &spread[])`,
      '{',
      '    if(rates_total < 1) return 0;',
    ];
    const arrays = [...this.arrays];
    if (this.trueRangeUsed) arrays.push({ name: '_tr', type: 'double' });
    for (const array of arrays) {
      lines.push(`    ArrayResize(${array.name}, rates_total);`);
    }
    lines.push(
      '    const int first = prev_calculated > 0 ? prev_calculated - 1 : 0;',
      '    for(int bar = first; bar < rates_total; bar++)',
      '    {',
    );
    if (this.trueRangeUsed) {
      lines.push('        _tr[bar] = nk_tr(high, low, close, bar);');
    }
    lines.push(...this.body.lines, '    }', '    return rates_total;', '}');
    return lines;
  }
}

export const exportMql5 = (analysis: Analysis): ExportResult => {
  const failed = analysis.diagnostics.some((item) => item.severity === 'error');
  if (failed) return failedExport(analysis.program.span);
  return new Mql5Emitter(analysis).run();
};
