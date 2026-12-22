import type { Value } from '../runtime/value';
import type {
  CallExpression,
  Expression,
  Program,
  Qualifier,
  Statement,
  VariableDeclaration,
} from '../syntax/ast';
import { DiagnosticBag } from '../syntax/diagnostics';
import type { SourceFile, Span } from '../syntax/source';
import { evaluateConst, type ConstEnvironment } from './const-eval';
import type {
  CallInfo,
  ExprInfo,
  FunctionSymbol,
  OutputPlan,
  AnchorLock,
  RecordSymbol,
  ParamDefinition,
  Resolution,
  ScriptInfo,
  VariableOrigin,
  VariableSymbol,
} from './symbols';
import {
  QUALIFIER_LABEL,
  compareQualifiers,
  isAssignable,
  minQualifier,
  typeToString,
  type Type,
} from './types';
import type { FunctionFrame } from './check-support';

export abstract class CheckerBase {
  protected readonly diagnostics = new DiagnosticBag();

  protected readonly infos = new Map<number, ExprInfo>();

  protected readonly resolutions = new Map<number, Resolution>();

  protected readonly calls = new Map<number, CallInfo>();

  protected readonly declarations = new Map<
    number,
    readonly VariableSymbol[]
  >();

  protected readonly functions = new Map<number, FunctionSymbol>();

  protected readonly records = new Map<string, RecordSymbol>();

  protected readonly recordNames = new Set<string>();
  protected readonly enums = new Map<string, readonly string[]>();
  protected readonly enumMembers = new Map<number, string>();

  protected readonly fieldIndices = new Map<number, number>();

  protected readonly userFunctions = new Map<string, FunctionSymbol>();

  protected readonly paramDefinitions: ParamDefinition[] = [];

  protected readonly outputPlans: OutputPlan[] = [];

  protected readonly anchorNames: string[] = [];
  protected readonly anchorLocks: Record<string, AnchorLock> = {};

  protected readonly scopes: Map<string, VariableSymbol>[] = [new Map()];

  protected readonly frames: FunctionFrame[] = [];

  protected readonly environment: ConstEnvironment = {
    resolve: (node) => this.resolutions.get(node.id),
    call: (node) => this.calls.get(node.id),
  };

  protected nextSymbol = 1;

  protected conditional = 0;

  protected loops = 0;

  protected onScope = 0;

  protected onOrigin = 0;

  protected script: ScriptInfo = {
    kind: 'indicator',
    title: 'Untitled',
    short: '',
    overlay: false,
    precision: undefined,
    strategy: undefined,
  };

  protected readonly source: SourceFile;

  protected readonly program: Program;

  constructor(
    source: SourceFile,
    program: Program,
    diagnostics: DiagnosticBag,
  ) {
    this.source = source;
    this.program = program;
    for (const item of diagnostics.toArray()) {
      this.diagnostics.report(
        item.severity,
        item.code,
        item.message,
        item.span,
      );
    }
  }

  protected error(code: string, message: string, span: Span): void {
    this.diagnostics.error(code, message, span);
  }

  protected warn(code: string, message: string, span: Span): void {
    this.diagnostics.warning(code, message, span);
  }

  protected constant(node: Expression): Value | undefined {
    return evaluateConst(node, this.environment)?.value;
  }

  protected pushScope(): void {
    this.scopes.push(new Map());
  }

  protected popScope(): void {
    this.scopes.pop();
  }

  protected lookup(name: string): VariableSymbol | undefined {
    for (let index = this.scopes.length - 1; index >= 0; index -= 1) {
      const found = this.scopes[index]?.get(name);
      if (found) return found;
    }
    return undefined;
  }

  protected newSymbol(
    name: string,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
    polymorphic: boolean,
  ): VariableSymbol {
    return {
      kind: 'variable',
      id: this.nextSymbol++,
      name,
      origin,
      type,
      qualifier,
      global:
        this.frames.length === 0 &&
        (this.scopes.length === 1 || this.scopes.length === this.onScope),
      history: false,
      defining: false,
      polymorphic,
      requirement: undefined,
    };
  }

  protected declare(
    name: string,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
    span: Span,
    polymorphic = false,
  ): VariableSymbol {
    const scope = this.scopes[this.scopes.length - 1];
    const symbol = this.newSymbol(name, origin, type, qualifier, polymorphic);
    if (scope?.has(name))
      this.error('S003', `'${name}' is already declared in this scope`, span);
    scope?.set(name, symbol);
    return symbol;
  }

  protected requireQualifier(
    expression: ExprInfo,
    needs: Qualifier,
    span: Span,
    what: string,
  ): void {
    for (const symbol of expression.params) {
      symbol.requirement = symbol.requirement
        ? minQualifier(symbol.requirement, needs)
        : needs;
    }
    if (compareQualifiers(expression.qualifier, needs) > 0) {
      this.error(
        'S040',
        `${what} must be ${QUALIFIER_LABEL[needs]}, but this expression is ${QUALIFIER_LABEL[expression.qualifier]}`,
        span,
      );
    }
  }

  protected expect(
    expected: Type,
    actual: Type,
    span: Span,
    what: string,
  ): void {
    if (!isAssignable(expected, actual)) {
      this.error(
        'S020',
        `${what} must be ${typeToString(expected)}, but this is ${typeToString(actual)}`,
        span,
      );
    }
  }

  protected abstract checkCall(node: CallExpression): ExprInfo;

  protected abstract checkLocalStatement(
    statement: Statement,
  ): ExprInfo | undefined;

  protected abstract checkTopLevelDeclaration(
    statement: VariableDeclaration,
  ): void;
}
