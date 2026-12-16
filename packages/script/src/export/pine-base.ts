import type { Analysis, FunctionSymbol, OutputPlan } from '../semantic/symbols';
import type { Expression, Statement } from '../syntax/ast';
import type { Span } from '../syntax/source';
import { atom, type Emitted, type ExportDiagnostic } from './emit';
import { PINE_RESERVED } from './pine-names';
import type { Scope } from './pine-support';

export abstract class PineEmitterBase {
  protected readonly root: Scope = { lines: [], pending: [], indent: 0 };

  protected scope: Scope = this.root;

  protected readonly diagnostics: ExportDiagnostic[] = [];

  protected readonly emittedFunctions = new Set<number>();

  protected temporaries = 0;

  protected conditional = 0;

  protected frameBlocks = 0;

  protected frameText = false;

  protected readonly aliases = new Map<string, string>();

  protected readonly analysis: Analysis;

  constructor(analysis: Analysis) {
    this.analysis = analysis;
  }

  protected report(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'error', message, span });
  }

  protected warn(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'warning', message, span });
  }

  protected indentation(): string {
    return '    '.repeat(this.scope.indent);
  }

  protected line(text: string): void {
    const indent = this.indentation();
    for (const pending of this.scope.pending) {
      this.scope.lines.push(`${indent}${pending}`);
    }
    this.scope.pending = [];
    this.scope.lines.push(`${indent}${text}`);
  }

  protected hoist(text: string): Emitted {
    this.temporaries += 1;
    const name = `_t${this.temporaries}`;
    this.scope.pending.push(`${name} = ${text}`);
    return atom(name);
  }

  protected name(raw: string): string {
    const alias = this.aliases.get(raw);
    if (alias) return alias;
    return PINE_RESERVED.has(raw) ? `${raw}_` : raw;
  }

  protected abstract isAnchor(node: Expression): boolean;

  protected abstract emitDeclaration(
    statement: Statement & { kind: 'declaration' },
    topLevel: boolean,
  ): void;

  protected abstract ensureFunction(symbol: FunctionSymbol): void;

  protected abstract emitStatements(
    statements: readonly Statement[],
    valueUsed: boolean,
  ): void;

  protected abstract emitOutput(plan: OutputPlan): void;

  protected abstract numberProp(
    plan: OutputPlan,
    key: string,
  ): string | undefined;

  protected abstract choice(
    table: Readonly<Record<string, string>>,
    plan: OutputPlan,
    key: string,
  ): string | undefined;
}
