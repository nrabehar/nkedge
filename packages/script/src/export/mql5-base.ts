import type {
  Analysis,
  OutputPlan,
  ParamDefinition,
  VariableSymbol,
} from '../semantic/symbols';
import { isPrimitive, type Type } from '../semantic/types';
import type { IfExpression, Statement } from '../syntax/ast';
import type { Span } from '../syntax/source';
import { type Emitted, type ExportDiagnostic } from './emit';
import { MQL5_RESERVED } from './mql5-names';
import type { Scope, Plot, Level } from './mql5-support';

export abstract class Mql5EmitterBase {
  protected readonly diagnostics: ExportDiagnostic[] = [];

  protected readonly warned = new Set<string>();

  protected readonly used = new Set<string>(['NK_NA']);

  protected readonly inputs: string[] = [];

  protected readonly arrays: { name: string; type: string }[] = [];

  protected readonly globals: string[] = [];

  protected readonly plots: Plot[] = [];

  protected readonly levels: Level[] = [];

  protected readonly paramDefinitions = new Map<number, ParamDefinition>();

  protected readonly paramArrays = new Map<number, string>();

  protected readonly globalSeries = new Map<number, string>();

  protected readonly localNames = new Map<number, string>();

  protected readonly localArrays = new Set<number>();

  protected readonly body: Scope = { lines: [], pending: [], indent: 2 };

  protected scope: Scope = this.body;

  protected counters = new Map<string, number>();

  protected prefix = '';

  protected loops = 0;

  protected lastGroup: string | undefined;

  protected trueRangeUsed = false;

  protected sourceEnumUsed = false;

  protected bufferCount = 0;

  protected drawsUsed = false;

  protected readonly orders: string[] = [];

  protected readonly analysis: Analysis;

  constructor(analysis: Analysis) {
    this.analysis = analysis;
  }

  protected fail(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'error', message, span });
  }

  protected warn(code: string, message: string, span: Span): void {
    const key = `${code}:${message}`;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    this.diagnostics.push({ code, severity: 'warning', message, span });
  }

  protected use(key: string): void {
    this.used.add(key);
  }

  protected count(kind: string): number {
    const next = (this.counters.get(kind) ?? 0) + 1;
    this.counters.set(kind, next);
    return next;
  }

  protected safe(raw: string): string {
    return MQL5_RESERVED.has(raw) ||
      raw.startsWith('_') ||
      raw.startsWith('nk_')
      ? `${raw}_`
      : raw;
  }

  protected typeOf(type: Type): string {
    if (isPrimitive(type, 'bool')) return 'bool';
    if (isPrimitive(type, 'text')) return 'string';
    if (isPrimitive(type, 'color')) return 'color';
    if (type.kind === 'list') {
      this.fail(
        'E100',
        'Lists cannot be exported to MQL5',
        this.analysis.program.span,
      );
    }
    return 'double';
  }

  protected declareSeries(type: string, prefix = '_s'): string {
    const name = `${prefix}${String(this.count(prefix))}`;
    this.arrays.push({ name, type });
    return name;
  }

  protected line(text: string): void {
    this.flush();
    this.scope.lines.push(`${'    '.repeat(this.scope.indent)}${text}`);
  }

  protected flush(): void {
    const pending = this.scope.pending;
    this.scope.pending = [];
    for (const item of pending) {
      this.scope.lines.push(`${'    '.repeat(this.scope.indent)}${item}`);
    }
  }

  protected defer(text: string): void {
    this.scope.pending.push(text);
  }

  protected get expert(): boolean {
    return this.analysis.script.kind === 'strategy';
  }

  protected abstract isAnchor(symbol: VariableSymbol): boolean;

  protected abstract emitStatements(statements: readonly Statement[]): void;

  protected abstract lastValue(statement: Statement): Emitted;

  protected abstract emitIf(
    node: IfExpression,
    assignTo: string | undefined,
  ): void;

  protected abstract emitOutput(plan: OutputPlan): void;

  protected abstract emitDraw(plan: OutputPlan): void;

  protected abstract emitAlert(plan: OutputPlan): void;

  protected abstract emitTrace(plan: OutputPlan): void;
}
