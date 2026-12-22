import type { Analysis } from '../semantic/symbols';
import { failedExport, quote, type ExportResult } from './emit';
import { DRAW_LIMITS, numberText, TIMEFRAME_FUNCTION } from './pine-support';
import { PineOutputEmitter } from './pine-output';

class PineEmitter extends PineOutputEmitter {
  run(): ExportResult {
    this.scope.lines.push('//@version=6');
    this.scope.lines.push(this.header());
    this.scope.lines.push(...this.riskLines());
    this.scope.lines.push('');
    for (const statement of this.analysis.program.body) {
      this.emitTopLevel(statement);
    }
    if (this.frameText) this.root.lines.splice(3, 0, ...TIMEFRAME_FUNCTION);
    return {
      code: `${this.scope.lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trimEnd()}\n`,
      diagnostics: this.diagnostics,
    };
  }

  protected header(): string {
    const { script, program } = this.analysis;
    const span = program.header?.span ?? program.span;
    const options: string[] = [quote(script.title)];
    if (script.short !== '') options.push(`shorttitle=${quote(script.short)}`);
    options.push(`overlay=${script.overlay}`);
    if (script.precision !== undefined) {
      options.push(`precision=${script.precision}`);
    }
    for (const [shape, option] of DRAW_LIMITS) {
      if (this.drawsShape(shape)) options.push(`${option}=500`);
    }
    switch (script.kind) {
      case 'indicator':
      case 'tool':
        return `indicator(${options.join(', ')})`;
      case 'strategy':
        return `strategy(${[...options, ...this.strategyOptions()].join(', ')})`;
      default:
        this.report(
          'E001',
          `A ${script.kind} script has no Pine equivalent`,
          span,
        );
        return `indicator(${quote(script.title)})`;
    }
  }

  protected strategyOptions(): string[] {
    const settings = this.analysis.script.strategy;
    if (!settings) return [];
    const quantity = {
      percent: 'strategy.percent_of_equity',
      units: 'strategy.fixed',
      cash: 'strategy.cash',
    }[settings.sizing];
    const margin = numberText(100 / settings.leverage);
    const options = [
      `initial_capital=${numberText(settings.capital)}`,
      `default_qty_type=${quantity}`,
      `default_qty_value=${numberText(settings.size)}`,
      `pyramiding=${settings.pyramiding}`,
      `margin_long=${margin}`,
      `margin_short=${margin}`,
    ];
    if (settings.commission > 0) {
      options.push(
        'commission_type=strategy.commission.percent',
        `commission_value=${numberText(settings.commission)}`,
      );
    }
    if (settings.slippage > 0) {
      options.push(`slippage=${numberText(settings.slippage)}`);
    }
    if (settings.fill === 'close') options.push('process_orders_on_close=true');
    return options;
  }

  protected riskLines(): string[] {
    const settings = this.analysis.script.strategy;
    if (!settings) return [];
    const lines: string[] = [];
    if (settings.allow !== 'both') {
      lines.push(
        `strategy.risk.allow_entry_in(strategy.direction.${settings.allow})`,
      );
    }
    if (settings.maxDrawdown > 0) {
      lines.push(
        `strategy.risk.max_drawdown(${numberText(settings.maxDrawdown)}, strategy.percent_of_equity)`,
      );
    }
    if (settings.maxDailyLoss > 0) {
      lines.push(
        `strategy.risk.max_intraday_loss(${numberText(settings.maxDailyLoss)}, strategy.percent_of_equity)`,
      );
    }
    if (settings.maxDailyOrders > 0) {
      lines.push(
        `strategy.risk.max_intraday_filled_orders(${String(settings.maxDailyOrders)})`,
      );
    }
    return lines;
  }

  protected drawsShape(shape: string): boolean {
    return this.analysis.outputs.some(
      (plan) =>
        plan.kind === 'draw' &&
        (plan.statement.shape === 'ellipse' ? 'box' : plan.statement.shape) ===
          shape,
    );
  }
}

export const exportPine = (analysis: Analysis): ExportResult => {
  const failed = analysis.diagnostics.some((item) => item.severity === 'error');
  if (failed) return failedExport(analysis.program.span);
  return new PineEmitter(analysis).run();
};
