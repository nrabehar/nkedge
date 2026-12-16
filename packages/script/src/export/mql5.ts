import type {
  Analysis,
  CallInfo,
  FunctionSymbol,
  OutputPlan,
  ParamDefinition,
  VariableSymbol,
} from '../semantic/symbols';
import { isPrimitive, type Type } from '../semantic/types';
import { PALETTE } from '../stdlib/color';
import type {
  CallExpression,
  Expression,
  IfExpression,
  Statement,
} from '../syntax/ast';
import type { Span } from '../syntax/source';
import {
  ADDITIVE,
  AND,
  atom,
  COMPARISON,
  EQUALITY,
  failedExport,
  MULTIPLICATIVE,
  OR,
  quote,
  TERNARY,
  UNARY,
  wrap,
  type Emitted,
  type ExportDiagnostic,
  type ExportResult,
} from './emit';
import {
  MQL5_LINE_STYLES,
  MQL5_PURE,
  MQL5_RAW_SERIES,
  MQL5_RESERVED,
  MQL5_SERIES_STYLES,
  MQL5_SHAPES,
  MQL5_SOURCES,
  MQL5_STATEFUL,
  MQL5_VALUES,
  type Operand,
  type StatefulCall,
} from './mql5-names';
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

interface Scope {
  lines: string[];
  pending: string[];
  indent: number;
}

interface Plot {
  draw: string;
  label: string;
  buffers: string[];
  colorBuffer?: string;
  colors: string[];
  width?: string;
  style?: string;
  arrow?: number;
  shift?: string;
  arrowShift?: number;
}

interface Level {
  value: string;
  label: string;
  color?: string;
  style: string;
  width?: string;
}

const BINARY_TEXT: Readonly<Record<string, [string, number]>> = {
  '||': ['||', OR],
  '&&': ['&&', AND],
  '==': ['==', EQUALITY],
  '!=': ['!=', EQUALITY],
  '<': ['<', COMPARISON],
  '<=': ['<=', COMPARISON],
  '>': ['>', COMPARISON],
  '>=': ['>=', COMPARISON],
  '+': ['+', ADDITIVE],
  '-': ['-', ADDITIVE],
  '*': ['*', MULTIPLICATIVE],
};

const COLOR_NAMES: ReadonlySet<number> = new Set(Object.values(PALETTE));

const colorLiteral = (rgba: number): string => {
  const red = (rgba >>> 24) & 255;
  const green = (rgba >>> 16) & 255;
  const blue = (rgba >>> 8) & 255;
  return `C'${String(red)},${String(green)},${String(blue)}'`;
};

const hasAlpha = (rgba: number): boolean => (rgba & 255) !== 255;

const numberLiteral = (value: number): string =>
  Number.isInteger(value) ? value.toFixed(1) : String(value);

const TRIVIAL = /^(?:-?\d+(?:\.\d+)?|_?\w+|\w+\[bar\])$/;

const MQL5_NOTE_SIZES: Readonly<Record<string, number>> = {
  normal: 10,
  tiny: 7,
  small: 8,
  large: 14,
  huge: 20,
};

const MQL5_NOTE_ANCHORS: Readonly<Record<string, string>> = {
  right: 'ANCHOR_LEFT',
  left: 'ANCHOR_RIGHT',
  above: 'ANCHOR_LOWER',
  below: 'ANCHOR_UPPER',
  center: 'ANCHOR_CENTER',
};

const DEFAULTS: Readonly<Record<string, string>> = {
  double: 'NK_NA',
  bool: 'false',
  string: '""',
  color: 'clrNONE',
};

class Mql5Emitter {
  private readonly diagnostics: ExportDiagnostic[] = [];
  private readonly warned = new Set<string>();
  private readonly used = new Set<string>(['NK_NA']);
  private readonly inputs: string[] = [];
  private readonly arrays: { name: string; type: string }[] = [];
  private readonly globals: string[] = [];
  private readonly plots: Plot[] = [];
  private readonly levels: Level[] = [];
  private readonly paramDefinitions = new Map<number, ParamDefinition>();
  private readonly paramArrays = new Map<number, string>();
  private readonly globalSeries = new Map<number, string>();
  private readonly localNames = new Map<number, string>();
  private readonly localArrays = new Set<number>();
  private readonly body: Scope = { lines: [], pending: [], indent: 2 };
  private scope: Scope = this.body;
  private counters = new Map<string, number>();
  private prefix = '';
  private loops = 0;
  private lastGroup: string | undefined;
  private trueRangeUsed = false;
  private sourceEnumUsed = false;
  private bufferCount = 0;
  private drawsUsed = false;
  private readonly orders: string[] = [];

  private readonly analysis: Analysis;
  constructor(analysis: Analysis) {
    this.analysis = analysis;
  }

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

  private fail(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'error', message, span });
  }

  private warn(code: string, message: string, span: Span): void {
    const key = `${code}:${message}`;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    this.diagnostics.push({ code, severity: 'warning', message, span });
  }

  private use(key: string): void {
    this.used.add(key);
  }

  private count(kind: string): number {
    const next = (this.counters.get(kind) ?? 0) + 1;
    this.counters.set(kind, next);
    return next;
  }

  private safe(raw: string): string {
    return MQL5_RESERVED.has(raw) ||
      raw.startsWith('_') ||
      raw.startsWith('nk_')
      ? `${raw}_`
      : raw;
  }

  private typeOf(type: Type): string {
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

  private declareSeries(type: string, prefix = '_s'): string {
    const name = `${prefix}${String(this.count(prefix))}`;
    this.arrays.push({ name, type });
    return name;
  }

  private line(text: string): void {
    this.flush();
    this.scope.lines.push(`${'    '.repeat(this.scope.indent)}${text}`);
  }

  private flush(): void {
    const pending = this.scope.pending;
    this.scope.pending = [];
    for (const item of pending) {
      this.scope.lines.push(`${'    '.repeat(this.scope.indent)}${item}`);
    }
  }

  private defer(text: string): void {
    this.scope.pending.push(text);
  }

  private emitTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.emitParam(statement.id);
        break;
      case 'declaration':
        this.emitGlobalDeclaration(statement);
        break;
      case 'anchor':
        this.emitAnchor(statement.name.name);
        break;
      case 'output': {
        const plan = this.analysis.outputs.find(
          (item) => item.statement === statement,
        );
        if (plan) this.emitOutput(plan);
        break;
      }
      default:
        break;
    }
    this.flush();
  }

  private emitAnchor(name: string): void {
    const safe = this.safe(name);
    if (this.lastGroup !== 'Anchors') {
      this.inputs.push('input group "Anchors"');
      this.lastGroup = 'Anchors';
    }
    this.inputs.push(
      `input datetime ${safe}_time = D'2026.01.01 00:00'; // ${name}`,
      `input double ${safe}_price = 0.0; // ${name}`,
    );
  }

  private isAnchor(symbol: VariableSymbol): boolean {
    return symbol.global && this.analysis.anchors.includes(symbol.name);
  }

  private emitParam(id: number): void {
    const symbol = this.analysis.declarations.get(id)?.[0];
    const definition = this.analysis.params.find(
      (item) => item.name === symbol?.name,
    );
    if (!symbol || !definition) return;
    this.paramDefinitions.set(symbol.id, definition);
    const name = this.safe(definition.name);
    const group = definition.group;
    if (group !== this.lastGroup) {
      this.inputs.push(`input group ${quote(group ?? 'General')}`);
      this.lastGroup = group;
    }
    const label = definition.label.replaceAll('\n', ' ');
    const fallback = definition.defaultValue;
    switch (definition.kind) {
      case 'int':
        this.inputs.push(
          `input int ${name} = ${String(fallback)}; // ${label}`,
        );
        return;
      case 'number':
        this.inputs.push(
          `input double ${name} = ${numberLiteral(Number(fallback))}; // ${label}`,
        );
        return;
      case 'bool':
        this.inputs.push(
          `input bool ${name} = ${String(fallback)}; // ${label}`,
        );
        return;
      case 'color':
        this.inputs.push(
          `input color ${name} = ${colorLiteral(Number(fallback))}; // ${label}`,
        );
        return;
      case 'source': {
        this.sourceEnumUsed = true;
        this.use('nk_source');
        this.inputs.push(
          `input NkSource ${name} = ${MQL5_SOURCES[String(fallback)] ?? 'NK_SRC_CLOSE'}; // ${label}`,
        );
        const array = this.declareSeries('double', '_src');
        this.paramArrays.set(symbol.id, array);
        this.line(
          `${array}[bar] = nk_source(${name}, bar, open, high, low, close, tick_volume);`,
        );
        return;
      }
      case 'choice': {
        const options = (definition.options ?? []).join(' | ');
        this.inputs.push(
          `input string ${name} = ${quote(String(fallback))}; // ${label} (${options})`,
        );
        return;
      }
      default:
        this.inputs.push(
          `input string ${name} = ${quote(String(fallback))}; // ${label}`,
        );
    }
  }

  private emitGlobalDeclaration(
    statement: Statement & { kind: 'declaration' },
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    for (const symbol of symbols) {
      const name = this.safe(symbol.name);
      this.arrays.push({ name, type: this.typeOf(symbol.type) });
      this.globalSeries.set(symbol.id, name);
    }
    if (statement.recurrence) {
      const initial = this.expression(statement.initializer);
      const next = this.expression(statement.recurrence);
      const name = this.globalSeries.get(symbols[0]?.id ?? -1) ?? '_';
      this.line(
        `${name}[bar] = bar == 0 ? ${wrap(initial, TERNARY + 1)} : ${wrap(next, TERNARY + 1)};`,
      );
      return;
    }
    const value = this.expression(statement.initializer);
    if (symbols.length === 1) {
      const name = this.globalSeries.get(symbols[0]?.id ?? -1) ?? '_';
      this.line(`${name}[bar] = ${value.text};`);
      return;
    }
    symbols.forEach((symbol, index) => {
      const name = this.globalSeries.get(symbol.id) ?? '_';
      const part = value.parts?.[index];
      if (!part) {
        this.fail('E100', 'This tuple cannot be exported', statement.span);
        return;
      }
      this.line(`${name}[bar] = ${part.text};`);
    });
  }

  private emitStatements(statements: readonly Statement[]): void {
    for (const statement of statements) this.emitStatement(statement);
  }

  private emitStatement(statement: Statement): void {
    switch (statement.kind) {
      case 'declaration':
        this.emitLocalDeclaration(statement);
        break;
      case 'assignment':
        this.emitAssignment(statement);
        break;
      case 'expressionStatement':
        if (statement.expression.kind === 'if') {
          this.emitIf(statement.expression, undefined);
        } else {
          this.expression(statement.expression);
        }
        break;
      case 'for':
        this.emitFor(statement);
        break;
      case 'forIn':
        this.fail(
          'E100',
          'Lists cannot be exported to MQL5',
          statement.iterable.span,
        );
        break;
      case 'while':
        this.emitWhile(statement);
        break;
      case 'break':
        this.line('break;');
        break;
      case 'continue':
        this.line('continue;');
        break;
      case 'return':
        this.fail(
          'E300',
          'An early return cannot be exported; end the function with its result',
          statement.span,
        );
        break;
      default:
        break;
    }
    this.flush();
  }

  private localName(symbol: VariableSymbol): string {
    const name = `${this.prefix}${symbol.name}`;
    this.localNames.set(symbol.id, name);
    this.localArrays.delete(symbol.id);
    return name;
  }

  private emitLocalDeclaration(
    statement: Statement & { kind: 'declaration' },
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const value = this.expression(statement.initializer);
    symbols.forEach((symbol, index) => {
      const part = symbols.length === 1 ? value : value.parts?.[index];
      if (!part) {
        this.fail('E100', 'This tuple cannot be exported', statement.span);
        return;
      }
      const name = this.localName(symbol);
      this.line(`${this.typeOf(symbol.type)} ${name} = ${part.text};`);
    });
  }

  private emitAssignment(statement: Statement & { kind: 'assignment' }): void {
    const target = statement.target;
    if (target.kind !== 'identifier') {
      this.fail('E100', 'Lists cannot be exported to MQL5', statement.span);
      return;
    }
    const name = this.reference(target).text;
    const value = this.expression(statement.value);
    switch (statement.operator) {
      case '/=':
        this.use('nk_div');
        this.line(`${name} = nk_div(${name}, ${value.text});`);
        return;
      case '%=':
        this.use('nk_mod');
        this.line(`${name} = nk_mod(${name}, ${value.text});`);
        return;
      default:
        this.line(`${name} ${statement.operator} ${value.text};`);
    }
  }

  private block(
    statements: readonly Statement[],
    assignTo: string | undefined,
  ): void {
    this.line('{');
    this.scope.indent += 1;
    const last = statements[statements.length - 1];
    const head = assignTo && last ? statements.slice(0, -1) : statements;
    this.emitStatements(head);
    if (assignTo && last) {
      const value = this.lastValue(last);
      this.line(`${assignTo} = ${value.text};`);
    }
    this.scope.indent -= 1;
    this.line('}');
  }

  private lastValue(statement: Statement): Emitted {
    if (statement.kind === 'expressionStatement') {
      return this.expression(statement.expression);
    }
    if (statement.kind === 'return' && statement.value) {
      return this.expression(statement.value);
    }
    this.emitStatement(statement);
    return atom('NK_NA');
  }

  private emitIf(node: IfExpression, assignTo: string | undefined): void {
    const condition = this.expression(node.condition);
    this.line(`if(${condition.text})`);
    this.block(node.consequent.statements, assignTo);
    if (!node.otherwise) return;
    this.line('else');
    if (node.otherwise.kind === 'if') {
      this.line('{');
      this.scope.indent += 1;
      this.emitIf(node.otherwise, assignTo);
      this.scope.indent -= 1;
      this.line('}');
      return;
    }
    this.block(node.otherwise.statements, assignTo);
  }

  private emitFor(statement: Statement & { kind: 'for' }): void {
    const variable = this.analysis.declarations.get(statement.id)?.[0];
    if (!variable) return;
    this.use('nk_in');
    const id = String(this.count('_loop'));
    const from = this.expression(statement.from);
    const to = this.expression(statement.to);
    const step = statement.step ? this.expression(statement.step) : undefined;
    this.line(`const double _lo${id} = ${from.text};`);
    this.line(`const double _hi${id} = ${to.text};`);
    this.line(
      `const double _by${id} = ${step ? step.text : `(_lo${id} <= _hi${id} ? 1.0 : -1.0)`};`,
    );
    const name = this.localName(variable);
    this.line(
      `for(double ${name} = _lo${id}; nk_in(${name}, _hi${id}, _by${id}); ${name} += _by${id})`,
    );
    this.loops += 1;
    this.block(statement.body.statements, undefined);
    this.loops -= 1;
  }

  private emitWhile(statement: Statement & { kind: 'while' }): void {
    this.line('while(true)');
    this.line('{');
    this.scope.indent += 1;
    const condition = this.expression(statement.condition);
    this.line(`if(!(${condition.text})) break;`);
    this.loops += 1;
    this.emitStatements(statement.body.statements);
    this.loops -= 1;
    this.scope.indent -= 1;
    this.line('}');
  }

  private get expert(): boolean {
    return this.analysis.script.kind === 'strategy';
  }

  private emitOutput(plan: OutputPlan): void {
    if (this.expert) {
      this.emitExpertOutput(plan);
      return;
    }
    switch (plan.kind) {
      case 'show':
        this.emitShow(plan);
        return;
      case 'level':
        this.emitLevel(plan);
        return;
      case 'fill':
        this.emitFill(plan);
        return;
      case 'shade':
        this.warn(
          'W101',
          'MQL5 has no background shading; the shade is skipped',
          plan.statement.span,
        );
        return;
      case 'mark':
        this.emitMark(plan);
        return;
      case 'draw':
        this.emitDraw(plan);
        return;
      default:
        this.emitAlert(plan);
    }
  }

  private emitExpertOutput(plan: OutputPlan): void {
    if (
      plan.kind === 'enter' ||
      plan.kind === 'exit' ||
      plan.kind === 'cancel'
    ) {
      this.emitOrder(plan);
      return;
    }
    this.warn(
      'W102',
      'An Expert Advisor draws nothing; plots, marks, shapes and alerts are skipped',
      plan.statement.span,
    );
  }

  private orderValue(plan: OutputPlan, key: string): string {
    const node = plan.dynamic[key];
    if (node) {
      const value = this.expression(node);
      const name = this.declareSeries('double', '_o');
      this.line(`${name}[bar] = ${value.text};`);
      return `${name}[signal]`;
    }
    const value = plan.props[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? numberLiteral(value)
      : 'NK_NA';
  }

  private emitOrder(plan: OutputPlan): void {
    const statement = plan.statement;
    const condition = statement.condition;
    if (!condition) return;
    const span = statement.span;
    const trail = plan.props.trail;
    if (
      plan.dynamic.trail ||
      (typeof trail === 'number' && Number.isFinite(trail))
    ) {
      this.fail(
        'E120',
        'A trailing stop cannot be exported to MQL5 yet. Use a stop level instead',
        span,
      );
    }
    const test = this.expression(condition);
    const flag = this.declareSeries('double', '_o');
    this.line(`${flag}[bar] = ${wrap(test, TERNARY + 1)} ? 1.0 : 0.0;`);
    const comment = quote(plan.title.slice(0, 31));
    const side = statement.side === 'short' ? -1 : statement.side ? 1 : 0;
    if (plan.kind === 'cancel') {
      this.orders.push(
        `if(${flag}[signal] > 0.5) nk_cancel(${String(side)}, "");`,
      );
      return;
    }
    if (plan.kind === 'exit') {
      if (this.orderValue(plan, 'size') !== 'NK_NA') {
        this.fail(
          'E121',
          'Closing part of a position cannot be exported to MQL5 yet',
          span,
        );
      }
      const kind =
        side > 0 ? 'POSITION_TYPE_BUY' : side < 0 ? 'POSITION_TYPE_SELL' : '-1';
      this.orders.push(
        `if(${flag}[signal] > 0.5) nk_close_positions(${kind});`,
      );
      return;
    }
    const settings = this.analysis.script.strategy;
    const size = this.orderValue(plan, 'size');
    const units = `nk_units(${size === 'NK_NA' ? numberLiteral(settings?.size ?? 100) : size})`;
    const expire = Math.max(1, Math.trunc(Number(plan.props.expire)) || 1);
    const args = [
      side < 0 ? 'false' : 'true',
      comment,
      units,
      this.orderValue(plan, 'limit'),
      this.orderValue(plan, 'trigger'),
      this.orderValue(plan, 'stop'),
      this.orderValue(plan, 'target'),
      String(expire),
    ];
    this.orders.push(`if(${flag}[signal] > 0.5) nk_enter(${args.join(', ')});`);
  }

  private buffer(): string {
    const name = `_b${String(this.bufferCount)}`;
    this.bufferCount += 1;
    return name;
  }

  private initText(
    expression: Expression,
    span: Span,
    silent = false,
  ): string | undefined {
    const saved = this.scope;
    this.scope = { lines: [], pending: [], indent: 0 };
    const value = this.expression(expression);
    const dirty =
      this.scope.lines.length > 0 ||
      this.scope.pending.length > 0 ||
      /\bbar\b/.test(value.text);
    this.scope = saved;
    if (dirty) {
      if (!silent) {
        this.fail(
          'E200',
          'MQL5 reads this setting once when the indicator starts; it cannot change bar by bar',
          span,
        );
      }
      return undefined;
    }
    return value.text;
  }

  private palette(
    expression: Expression,
  ): { index: string; colors: string[] } | undefined {
    const colors: string[] = [];
    const build = (node: Expression): string | undefined => {
      if (node.kind === 'if') {
        const whenTrue = this.single(node.consequent);
        const otherwise = node.otherwise;
        const whenFalse =
          otherwise?.kind === 'if'
            ? otherwise
            : otherwise
              ? this.single(otherwise)
              : undefined;
        if (!whenTrue || !whenFalse) return undefined;
        const condition = this.expression(node.condition);
        const first = build(whenTrue);
        const second = build(whenFalse);
        if (first === undefined || second === undefined) return undefined;
        return `${wrap(condition, TERNARY + 1)} ? ${first} : ${second}`;
      }
      const text = this.initText(node, node.span, true);
      if (text === undefined) return undefined;
      let position = colors.indexOf(text);
      if (position < 0) {
        colors.push(text);
        position = colors.length - 1;
      }
      return `${String(position)}.0`;
    };
    const index = build(expression);
    if (index === undefined || colors.length > 64) {
      this.fail(
        'E200',
        'MQL5 can switch between fixed colors, but it cannot compute a color bar by bar',
        expression.span,
      );
      return undefined;
    }
    return { index, colors };
  }

  private fillPair(
    plan: OutputPlan,
    upper: string,
    lower: string,
  ): [string, string] | undefined {
    const dynamic = plan.dynamic['color'];
    if (dynamic?.kind !== 'if' || dynamic.otherwise?.kind !== 'block') {
      return undefined;
    }
    const condition = dynamic.condition;
    const whenTrue = this.single(dynamic.consequent);
    const whenFalse = this.single(dynamic.otherwise);
    if (condition.kind !== 'binary' || !whenTrue || !whenFalse)
      return undefined;
    const operator = condition.operator;
    if (!['>', '>=', '<', '<='].includes(operator)) return undefined;
    const left = this.expression(condition.left).text;
    const right = this.expression(condition.right).text;
    const straight = left === upper && right === lower;
    const flipped = left === lower && right === upper;
    if (!straight && !flipped) return undefined;
    const greater = operator.startsWith('>') === straight;
    const first = this.initText(whenTrue, whenTrue.span, true);
    const second = this.initText(whenFalse, whenFalse.span, true);
    if (first === undefined || second === undefined) return undefined;
    return greater ? [first, second] : [second, first];
  }

  private colorOption(plan: OutputPlan, key = 'color'): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.initText(dynamic, dynamic.span);
    const value = plan.props[key];
    if (typeof value !== 'number') return undefined;
    if (hasAlpha(value) && !COLOR_NAMES.has(value)) {
      this.warn(
        'W100',
        'MQL5 colors have no transparency; the opacity is dropped',
        plan.statement.span,
      );
    }
    return colorLiteral(value);
  }

  private widthOption(plan: OutputPlan): string | undefined {
    const value = plan.props['width'];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic['width'];
    const text = dynamic ? this.initText(dynamic, dynamic.span) : undefined;
    return text === undefined ? undefined : `(int)(${text})`;
  }

  private shiftOption(plan: OutputPlan): string | undefined {
    const value = plan.props['offset'];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic['offset'];
    const text = dynamic ? this.initText(dynamic, dynamic.span) : undefined;
    return text === undefined ? undefined : `(int)(${text})`;
  }

  private emitShow(plan: OutputPlan): void {
    const subject = plan.statement.subject;
    if (!subject) return;
    const styleName = plan.props['style'];
    const style =
      MQL5_SERIES_STYLES[typeof styleName === 'string' ? styleName : 'line'] ??
      MQL5_SERIES_STYLES['line'];
    if (!style) return;
    if (style.warning) {
      this.warn('W100', style.warning, plan.statement.span);
    }
    this.use('nk_out');
    const value = this.expression(subject);
    const dynamic = plan.dynamic['color'];
    const colorful =
      dynamic?.kind === 'if' && !style.zero && style.draw !== 'DRAW_FILLING';
    const first = this.buffer();
    const buffers = [first];
    this.line(`${first}[bar] = nk_out(${value.text});`);
    let draw = style.draw;
    let colors: string[] = [];
    let colorBuffer: string | undefined;
    if (colorful) {
      const choice = this.palette(dynamic);
      if (choice) {
        colorBuffer = this.buffer();
        this.line(`${colorBuffer}[bar] = ${choice.index};`);
        colors = choice.colors;
        draw = draw.replace('DRAW_', 'DRAW_COLOR_');
      }
    } else {
      const fixed = this.colorOption(plan);
      if (fixed !== undefined) colors = style.zero ? [fixed, fixed] : [fixed];
    }
    if (style.zero) {
      const second = this.buffer();
      buffers.push(second);
      this.line(`${second}[bar] = 0.0;`);
    }
    const plot: Plot = { draw, label: plan.title, buffers, colors };
    if (colorBuffer) plot.colorBuffer = colorBuffer;
    const width = this.widthOption(plan);
    if (width !== undefined) plot.width = width;
    if (style.arrow !== undefined) plot.arrow = style.arrow;
    const shift = this.shiftOption(plan);
    if (shift !== undefined) plot.shift = shift;
    this.plots.push(plot);
  }

  private emitLevel(plan: OutputPlan): void {
    const subject = plan.statement.subject;
    if (!subject) return;
    const info = this.analysis.info.get(subject.id);
    if (info && (info.qualifier === 'run' || info.qualifier === 'bar')) {
      this.fail(
        'E200',
        'MQL5 draws a level at a price that is a constant or a param',
        subject.span,
      );
      return;
    }
    const styleName = plan.props['style'];
    const style =
      MQL5_LINE_STYLES[typeof styleName === 'string' ? styleName : 'solid'] ??
      'STYLE_SOLID';
    const color = this.colorOption(plan);
    const width = this.widthOption(plan);
    if (this.analysis.script.overlay) {
      this.use('nk_out');
      const value = this.expression(subject);
      const buffer = this.buffer();
      this.line(`${buffer}[bar] = nk_out(${value.text});`);
      const plot: Plot = {
        draw: 'DRAW_LINE',
        label: plan.title,
        buffers: [buffer],
        colors: color === undefined ? [] : [color],
        style,
      };
      if (width !== undefined) plot.width = width;
      this.plots.push(plot);
      return;
    }
    const price = this.initText(subject, subject.span);
    if (price === undefined) return;
    const level: Level = { value: price, label: plan.title, style };
    if (color !== undefined) level.color = color;
    if (width !== undefined) level.width = width;
    this.levels.push(level);
  }

  private emitFill(plan: OutputPlan): void {
    const { subject, target } = plan.statement;
    if (!subject || !target) return;
    this.use('nk_out');
    const upper = this.expression(subject);
    const lower = this.expression(target);
    const first = this.buffer();
    const second = this.buffer();
    this.line(`${first}[bar] = nk_out(${upper.text});`);
    this.line(`${second}[bar] = nk_out(${lower.text});`);
    let colors: string[] = [];
    if (plan.dynamic['color']?.kind === 'if') {
      const pair = this.fillPair(plan, upper.text, lower.text);
      if (pair) {
        colors = pair;
      } else {
        this.fail(
          'E200',
          'MQL5 fills with one color, or two colors depending on which edge is higher',
          plan.statement.span,
        );
      }
    } else {
      const color = this.colorOption(plan);
      if (color !== undefined) colors = [color, color];
    }
    this.plots.push({
      draw: 'DRAW_FILLING',
      label: plan.title,
      buffers: [first, second],
      colors,
    });
  }

  private emitMark(plan: OutputPlan): void {
    const condition = plan.statement.condition;
    if (!condition) return;
    const place = plan.props['place'];
    const shape = plan.props['shape'];
    const above = place !== 'below' && place !== 'bottom';
    if (place === 'top' || place === 'bottom') {
      this.warn(
        'W100',
        'MQL5 arrows follow the price; top and bottom are drawn above and below the bar',
        plan.statement.span,
      );
    }
    const text = plan.props['text'];
    if (typeof text === 'string' && text !== '') {
      this.warn(
        'W100',
        'MQL5 arrows cannot carry a text; the text is dropped',
        plan.statement.span,
      );
    }
    const test = this.expression(condition);
    const buffer = this.buffer();
    this.line(
      `${buffer}[bar] = ${wrap(test, TERNARY + 1)} ? ${above ? 'high' : 'low'}[bar] : EMPTY_VALUE;`,
    );
    const color = this.colorOption(plan);
    this.plots.push({
      draw: 'DRAW_ARROW',
      label: plan.title,
      buffers: [buffer],
      colors: color === undefined ? [] : [color],
      arrow: MQL5_SHAPES[typeof shape === 'string' ? shape : 'circle'] ?? 108,
      arrowShift: above ? -12 : 12,
    });
  }

  private drawColor(plan: OutputPlan, key: string): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.expression(dynamic).text;
    const value = plan.props[key];
    if (typeof value !== 'number') return undefined;
    if (hasAlpha(value) && !COLOR_NAMES.has(value)) {
      this.warn(
        'W100',
        'MQL5 colors have no transparency; the opacity is dropped',
        plan.statement.span,
      );
    }
    return colorLiteral(value);
  }

  private drawPoint(
    node: Expression | undefined,
    span: Span,
  ): [string, string] {
    const parts = node ? this.expression(node).parts : undefined;
    const time = parts?.[0];
    const price = parts?.[1];
    if (!time || !price) {
      this.fail('E100', 'This point cannot be exported', node?.span ?? span);
      return ['NK_NA', 'NK_NA'];
    }
    return [time.text, price.text];
  }

  private drawChoice(
    table: Readonly<Record<string, string | number>>,
    plan: OutputPlan,
    key: string,
  ): string {
    const entries = Object.entries(table);
    const fallback = String(entries[0]?.[1] ?? 0);
    const node = plan.dynamic[key];
    if (!node) {
      const word = plan.props[key];
      return String(
        (typeof word === 'string' ? table[word] : undefined) ?? fallback,
      );
    }
    const chosen = wrap(this.expression(node), EQUALITY + 1);
    const chain = entries
      .slice(1)
      .reduceRight(
        (otherwise, [word, value]) =>
          `${chosen} == ${quote(word)} ? ${String(value)} : ${otherwise}`,
        fallback,
      );
    return `(${chain})`;
  }

  private drawExtend(plan: OutputPlan): [string, string] {
    const node = plan.dynamic['extend'];
    if (!node) {
      const extend = plan.props['extend'];
      return [
        String(extend === 'left' || extend === 'both'),
        String(extend === 'right' || extend === 'both'),
      ];
    }
    const chosen = wrap(this.expression(node), EQUALITY + 1);
    return [
      `(${chosen} == "left" || ${chosen} == "both")`,
      `(${chosen} == "right" || ${chosen} == "both")`,
    ];
  }

  private arrowed(plan: OutputPlan): boolean {
    const arrow = plan.props['arrow'];
    return (
      plan.dynamic['arrow'] !== undefined ||
      (typeof arrow === 'string' && arrow !== 'none')
    );
  }

  private warnArrow(plan: OutputPlan, span: Span): void {
    const arrow = plan.props['arrow'];
    if (plan.dynamic['arrow'] !== undefined) {
      this.warn(
        'W100',
        'MQL5 takes an arrow as a constant; the arrow points to the end of the line',
        span,
      );
    } else if (arrow === 'both') {
      this.warn(
        'W100',
        'MQL5 arrowed lines have one head; the arrow points to the end of the line',
        span,
      );
    }
    const extend = plan.props['extend'];
    if (
      plan.dynamic['extend'] !== undefined ||
      (typeof extend === 'string' && extend !== 'none')
    ) {
      this.warn(
        'W100',
        'MQL5 arrowed lines cannot be extended; the extension is dropped',
        span,
      );
    }
  }

  private emitDraw(plan: OutputPlan): void {
    const statement = plan.statement;
    const shape = statement.shape ?? 'line';
    const [t1, p1] = this.drawPoint(statement.subject, statement.span);
    const [t2, p2] =
      shape === 'note'
        ? [t1, p1]
        : this.drawPoint(statement.target, statement.span);
    const condition = statement.condition
      ? wrap(this.expression(statement.condition), AND + 1)
      : 'bar == rates_total - 1';
    const prefix = `MQLInfoString(MQL_PROGRAM_NAME) + "_d${String(plan.id)}"`;
    const name = statement.condition
      ? `${prefix} + "_" + IntegerToString(bar % 500)`
      : prefix;
    this.drawsUsed = true;
    const color = this.drawColor(plan, 'color');
    const fill = this.drawColor(plan, 'fill');
    const width =
      this.widthOption(plan) ??
      (shape === 'box' || shape === 'ellipse' ? '1' : '2');
    const style = this.drawChoice(MQL5_LINE_STYLES, plan, 'style');
    let call: string;
    if (shape === 'line' && this.arrowed(plan)) {
      this.use('nk_arrow');
      const reversed = plan.props['arrow'] === 'start';
      const [ta, pa, tb, pb] = reversed ? [t2, p2, t1, p1] : [t1, p1, t2, p2];
      this.warnArrow(plan, statement.span);
      call = `nk_arrow(${name}, ${ta}, ${pa}, ${tb}, ${pb}, ${color ?? colorLiteral(0x2962ffff)}, ${width}, ${style});`;
    } else if (shape === 'line') {
      this.use('nk_line');
      const [left, right] = this.drawExtend(plan);
      call = `nk_line(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${left}, ${right});`;
    } else if (shape === 'ellipse') {
      this.use('nk_ellipse');
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 ellipses have one color; the fill color replaces the border color',
          statement.span,
        );
      }
      call = `nk_ellipse(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${fill ?? color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${String(fill !== undefined)});`;
    } else if (shape === 'box') {
      this.use('nk_box');
      if (
        plan.dynamic['extend'] !== undefined ||
        (plan.props['extend'] !== undefined && plan.props['extend'] !== 'none')
      ) {
        this.warn(
          'W100',
          'MQL5 rectangles cannot be extended; the extension is dropped',
          statement.span,
        );
      }
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 rectangles have one color; the fill color replaces the border color',
          statement.span,
        );
      }
      call = `nk_box(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${fill ?? color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${String(fill !== undefined)});`;
    } else {
      this.use('nk_note');
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 text objects have no background; the fill is dropped',
          statement.span,
        );
      }
      const dynamicText = plan.dynamic['text'];
      const fixed = plan.props['text'];
      const text = dynamicText
        ? this.expression(dynamicText).text
        : quote(
            typeof fixed === 'string' && fixed !== ''
              ? fixed
              : statement.title
                ? plan.title
                : '',
          );
      const size = this.drawChoice(MQL5_NOTE_SIZES, plan, 'size');
      const anchor = this.drawChoice(MQL5_NOTE_ANCHORS, plan, 'place');
      call = `nk_note(${name}, ${t1}, ${p1}, ${text}, ${color ?? colorLiteral(0xd1d4dcff)}, ${size}, ${anchor});`;
    }
    this.line(`if(${condition})`);
    this.line('{');
    this.scope.indent += 1;
    this.line(call);
    this.scope.indent -= 1;
    this.line('}');
  }

  private emitAlert(plan: OutputPlan): void {
    const condition = plan.statement.condition;
    if (!condition) return;
    const guard = `_alerted${String(this.count('_alert'))}`;
    this.globals.push(`datetime ${guard} = 0;`);
    const test = this.expression(condition);
    this.line(
      `if(${wrap(test, AND + 1)} && bar == rates_total - 1 && time[bar] != ${guard})`,
    );
    this.line('{');
    this.scope.indent += 1;
    this.line(`${guard} = time[bar];`);
    const dynamic = plan.dynamic['message'];
    const written = plan.props['message'];
    const message = dynamic
      ? this.expression(dynamic).text
      : quote(
          typeof written === 'string' && written !== '' ? written : plan.title,
        );
    this.line(`Alert(${message});`);
    this.scope.indent -= 1;
    this.line('}');
  }

  private expression(node: Expression): Emitted {
    switch (node.kind) {
      case 'number': {
        const result = atom(numberLiteral(node.value));
        if (Number.isInteger(node.value)) result.whole = String(node.value);
        return result;
      }
      case 'string':
        return atom(quote(node.value));
      case 'bool':
        return atom(String(node.value));
      case 'none':
        return atom('NK_NA');
      case 'color':
        return atom(colorLiteral(node.rgba));
      case 'identifier':
      case 'member':
        return this.reference(node);
      case 'unary': {
        const operand = this.expression(node.operand);
        const text = wrap(operand, UNARY);
        return {
          text: `${node.operator === '!' ? '!' : node.operator}${text}`,
          precedence: UNARY,
        };
      }
      case 'binary':
        return this.binary(node);
      case 'call':
        return this.call(node);
      case 'history':
        return this.history(node);
      case 'if':
        return this.conditionalValue(node);
      case 'tuple': {
        const parts = node.elements.map((item) => this.expression(item));
        return { ...(parts[0] ?? atom('NK_NA')), parts };
      }
      case 'on':
        this.fail(
          'E101',
          'Multi-timeframe on blocks cannot be exported to MQL5 yet. Export to Pine instead',
          node.span,
        );
        return atom('NK_NA');
      default:
        this.fail('E100', 'Lists cannot be exported to MQL5', node.span);
        return atom('NK_NA');
    }
  }

  private reference(node: Expression): Emitted {
    const resolution = this.analysis.resolutions.get(node.id);
    if (resolution?.kind === 'variable')
      return this.variable(resolution.symbol);
    if (resolution?.kind === 'value') {
      const spec = resolution.spec;
      if (spec.category === 'color') {
        const rgba = PALETTE[spec.name];
        return atom(rgba === undefined ? 'clrNONE' : colorLiteral(rgba));
      }
      if (MQL5_RAW_SERIES.has(spec.name)) {
        return {
          text: `${spec.name}[bar]`,
          precedence: 10,
          series: spec.name,
        };
      }
      if (spec.name === 'trueRange') {
        this.trueRangeUsed = true;
        this.use('nk_tr');
        return { text: '_tr[bar]', precedence: 10, series: '_tr' };
      }
      const mapped = MQL5_VALUES[spec.name];
      if (mapped === undefined) {
        this.fail('E100', `'${spec.name}' has no MQL5 equivalent`, node.span);
        return atom('NK_NA');
      }
      if (spec.name === 'frame.label') this.use('nk_frame');
      return atom(mapped);
    }
    return atom('NK_NA');
  }

  private variable(symbol: VariableSymbol): Emitted {
    if (this.isAnchor(symbol)) {
      const name = this.safe(symbol.name);
      const time = atom(`((double)${name}_time * 1000.0)`);
      return { ...time, parts: [time, atom(`${name}_price`)] };
    }
    const local = this.localNames.get(symbol.id);
    if (local !== undefined) {
      return this.localArrays.has(symbol.id)
        ? { text: `${local}[bar]`, precedence: 10, series: local }
        : atom(local);
    }
    const definition = this.paramDefinitions.get(symbol.id);
    if (definition) {
      const array = this.paramArrays.get(symbol.id);
      if (array)
        return { text: `${array}[bar]`, precedence: 10, series: array };
      const name = this.safe(definition.name);
      if (definition.kind === 'int') {
        return { text: `(double)${name}`, precedence: UNARY, whole: name };
      }
      return atom(name);
    }
    const series = this.globalSeries.get(symbol.id);
    if (series) return { text: `${series}[bar]`, precedence: 10, series };
    return atom(this.safe(symbol.name));
  }

  private isText(node: Expression): boolean {
    const type = this.analysis.info.get(node.id)?.type;
    return type !== undefined && isPrimitive(type, 'text');
  }

  private stringify(node: Expression, item: Emitted): string {
    const type = this.analysis.info.get(node.id)?.type;
    if (type && isPrimitive(type, 'text')) return item.text;
    if (type && isPrimitive(type, 'bool')) {
      return `(${item.text} ? "true" : "false")`;
    }
    if (type && isPrimitive(type, 'color')) {
      return `ColorToString(${item.text}, true)`;
    }
    this.use('nk_fmt');
    return `nk_fmt(${item.text}, -1)`;
  }

  private binary(node: Expression & { kind: 'binary' }): Emitted {
    const left = this.expression(node.left);
    const right = this.expression(node.right);
    switch (node.operator) {
      case '??':
        return this.fallback(node, left, right);
      case '/': {
        const divisor = node.right;
        if (divisor.kind === 'number' && divisor.value !== 0) {
          return {
            text: `${wrap(left, MULTIPLICATIVE)} / ${wrap(right, MULTIPLICATIVE + 1)}`,
            precedence: MULTIPLICATIVE,
          };
        }
        this.use('nk_div');
        return atom(`nk_div(${left.text}, ${right.text})`);
      }
      case '%':
        this.use('nk_mod');
        return atom(`nk_mod(${left.text}, ${right.text})`);
      default:
        break;
    }
    const entry = BINARY_TEXT[node.operator];
    if (!entry) return atom('NK_NA');
    const [symbol, precedence] = entry;
    const textual =
      node.operator === '+' &&
      this.isText(node.left) !== this.isText(node.right);
    const render = (operand: Expression, item: Emitted, minimum: number) =>
      textual && !this.isText(operand)
        ? this.stringify(operand, item)
        : wrap(item, minimum);
    return {
      text: `${render(node.left, left, precedence)} ${symbol} ${render(node.right, right, precedence + 1)}`,
      precedence,
    };
  }

  private fallback(node: Expression, left: Emitted, right: Emitted): Emitted {
    const type = this.analysis.info.get(node.id)?.type;
    if (type && !isPrimitive(type, 'number') && !isPrimitive(type, 'int')) {
      this.fail('E100', 'The ?? default only exports for numbers', node.span);
      return left;
    }
    this.use('nk_or');
    return atom(`nk_or(${left.text}, ${right.text})`);
  }

  private operand(expression: Expression | undefined): Operand | undefined {
    if (!expression) return undefined;
    const value = this.expression(expression);
    return {
      text: value.text,
      whole: value.whole ?? `(int)(${value.text})`,
      node: expression,
      type: this.analysis.info.get(expression.id)?.type,
    };
  }

  private call(node: CallExpression): Emitted {
    const info = this.analysis.calls.get(node.id);
    if (!info) return atom('NK_NA');
    if (info.callee.kind === 'function') {
      return this.inline(info.callee.symbol, info, node);
    }
    if (info.callee.kind !== 'builtin') return atom('NK_NA');
    const spec = info.callee.spec;
    if (spec.stateful) return this.stateful(spec.name, info, node);
    const translate = MQL5_PURE[spec.name];
    if (!translate) {
      this.fail('E100', `'${spec.name}' has no MQL5 equivalent`, node.span);
      return atom('NK_NA');
    }
    const args = info.args.map((item) => this.operand(item));
    const rest = info.rest.flatMap((item) => this.operand(item) ?? []);
    const text = translate({
      args,
      rest,
      context: {
        use: (key) => {
          this.use(key);
        },
        warn: (code, message) => {
          this.warn(code, message, node.span);
        },
        fail: (code, message) => {
          this.fail(code, message, node.span);
        },
      },
    });
    return atom(text);
  }

  private materialize(item: Emitted, type: string): string {
    if (item.series) return item.series;
    const array = this.declareSeries(type, '_a');
    this.defer(`${array}[bar] = ${item.text};`);
    return array;
  }

  private stateful(
    name: string,
    info: CallInfo,
    node: CallExpression,
  ): Emitted {
    const lowering = MQL5_STATEFUL[name];
    if (!lowering) {
      this.fail('E100', `'${name}' has no MQL5 equivalent`, node.span);
      return atom('NK_NA');
    }
    if (this.loops > 0) {
      this.fail(
        'E300',
        `'${name}' keeps a memory of past bars and cannot be exported from inside a loop`,
        node.span,
      );
      return atom('NK_NA');
    }
    const spec = info.callee.kind === 'builtin' ? info.callee.spec : undefined;
    const resultType = this.analysis.info.get(node.id)?.type;
    const elements =
      resultType?.kind === 'tuple' ? resultType.elements : [resultType];
    const out = elements.map((element) =>
      this.declareSeries(element ? this.typeOf(element) : 'double'),
    );
    const tmp = Array.from({ length: lowering.scratch }, () =>
      this.declareSeries('double', '_k'),
    );
    const operands = info.args.map((item) =>
      item ? this.expression(item) : undefined,
    );
    const arrays = new Map<number, string>();
    const call: StatefulCall = {
      series: (index) => {
        const known = arrays.get(index);
        if (known) return known;
        const item = operands[index];
        if (!item) return 'NK_NA';
        const type = spec?.params[index]?.type;
        const array = this.materialize(
          item,
          type ? this.typeOf(type) : 'double',
        );
        arrays.set(index, array);
        return array;
      },
      scalar: (index, fallback) => operands[index]?.text ?? fallback,
      whole: (index, fallback) => {
        const item = operands[index];
        if (!item) return fallback;
        return item.whole ?? `(int)(${item.text})`;
      },
      out,
      tmp,
      trueRange: () => {
        this.trueRangeUsed = true;
        this.use('nk_tr');
        return '_tr';
      },
    };
    const expression = lowering.build(call);
    for (const key of lowering.helpers) this.use(key);
    if (lowering.procedure) {
      this.defer(`${expression};`);
    } else {
      this.defer(`${out[0] ?? ''}[bar] = ${expression};`);
    }
    const parts = out.map((array): Emitted => ({
      text: `${array}[bar]`,
      precedence: 10,
      series: array,
    }));
    const head = parts[0] ?? atom('NK_NA');
    return out.length > 1 ? { ...head, parts } : head;
  }

  private inline(
    symbol: FunctionSymbol,
    info: CallInfo,
    node: CallExpression,
  ): Emitted {
    const outerPrefix = this.prefix;
    const prefix = `_f${String(this.count('_fn'))}_`;
    const bound = symbol.params.map((param, index) => {
      const expression =
        info.args[index] ?? symbol.declaration.params[index]?.defaultValue;
      return {
        param,
        value: expression ? this.expression(expression) : atom('NK_NA'),
      };
    });
    for (const { param, value } of bound) {
      if (param.history) {
        const array = this.declareSeries(this.typeOf(param.type), '_h');
        this.line(`${array}[bar] = ${value.text};`);
        this.localNames.set(param.id, array);
        this.localArrays.add(param.id);
      } else {
        const name = `${prefix}${param.name}`;
        this.line(`${this.typeOf(param.type)} ${name} = ${value.text};`);
        this.localNames.set(param.id, name);
        this.localArrays.delete(param.id);
      }
    }
    this.prefix = prefix;
    const statements = symbol.declaration.body.statements;
    this.emitStatements(statements.slice(0, -1));
    const last = statements[statements.length - 1];
    const result = last ? this.lastValue(last) : atom('NK_NA');
    this.prefix = outerPrefix;
    return this.bind(result, symbol.returnType, node.span);
  }

  private bind(value: Emitted, type: Type, span: Span): Emitted {
    if (value.parts && type.kind === 'tuple') {
      const parts = value.parts.map((part, index) => {
        const element = type.elements[index];
        const name = `_r${String(this.count('_r'))}`;
        this.line(
          `${element ? this.typeOf(element) : 'double'} ${name} = ${part.text};`,
        );
        return atom(name);
      });
      return { ...(parts[0] ?? atom('NK_NA')), parts };
    }
    if (type.kind === 'tuple') {
      this.fail('E100', 'This tuple cannot be exported', span);
      return atom('NK_NA');
    }
    if (value.series || TRIVIAL.test(value.text)) return value;
    const name = `_r${String(this.count('_r'))}`;
    this.line(`${this.typeOf(type)} ${name} = ${value.text};`);
    return atom(name);
  }

  private history(node: Expression & { kind: 'history' }): Emitted {
    const subject = this.expression(node.object);
    const type = this.analysis.info.get(node.object.id)?.type;
    const element = type ? this.typeOf(type) : 'double';
    const array = this.materialize(subject, element);
    const offset = node.offset ? this.expression(node.offset) : undefined;
    const back = offset ? (offset.whole ?? `(int)(${offset.text})`) : '1';
    const key =
      element === 'bool'
        ? 'nk_at_bool'
        : element === 'string'
          ? 'nk_at_text'
          : element === 'color'
            ? 'nk_at_color'
            : 'nk_at';
    this.use(key);
    return atom(`nk_at(${array}, bar, ${back})`);
  }

  private conditionalValue(node: IfExpression): Emitted {
    const info = this.analysis.info.get(node.id);
    const type = info?.type ?? { kind: 'any' as const };
    if (type.kind === 'tuple') {
      this.fail('E100', 'A conditional tuple cannot be exported', node.span);
      return atom('NK_NA');
    }
    const chain = this.ternary(node);
    if (chain) return chain;
    const mql = this.typeOf(type);
    const name = `_t${String(this.count('_t'))}`;
    this.line(`${mql} ${name} = ${DEFAULTS[mql] ?? 'NK_NA'};`);
    this.emitIf(node, name);
    return atom(name);
  }

  private single(block: { statements: Statement[] }): Expression | undefined {
    const only = block.statements[0];
    return block.statements.length === 1 && only?.kind === 'expressionStatement'
      ? only.expression
      : undefined;
  }

  private ternary(node: IfExpression): Emitted | undefined {
    const consequent = this.single(node.consequent);
    if (!consequent) return undefined;
    let alternative: Expression | IfExpression | undefined;
    if (node.otherwise?.kind === 'block') {
      alternative = this.single(node.otherwise);
      if (!alternative) return undefined;
    } else if (node.otherwise?.kind === 'if') {
      alternative = node.otherwise;
    }
    if (alternative?.kind === 'if' && !this.chainable(alternative)) {
      return undefined;
    }
    const condition = this.expression(node.condition);
    const whenTrue = this.expression(consequent);
    const whenFalse = alternative
      ? this.expression(alternative)
      : atom('NK_NA');
    return {
      text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(whenFalse, TERNARY)}`,
      precedence: TERNARY,
    };
  }

  private chainable(node: IfExpression): boolean {
    if (!this.single(node.consequent)) return false;
    if (!node.otherwise) return true;
    if (node.otherwise.kind === 'if') return this.chainable(node.otherwise);
    return this.single(node.otherwise) !== undefined;
  }

  private assembleExpert(): string {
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

  private assemble(): string {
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

  private initFunction(): string[] {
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

  private calculateFunction(name = 'OnCalculate'): string[] {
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
