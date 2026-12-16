import type {
  Analysis,
  FunctionSymbol,
  OutputPlan,
  ParamDefinition,
} from '../semantic/symbols';
import { isPrimitive } from '../semantic/types';
import { PALETTE } from '../stdlib/color';
import type {
  Block,
  CallExpression,
  Expression,
  IfExpression,
  OnExpression,
  Statement,
} from '../syntax/ast';
import type { Span } from '../syntax/source';
import { parseTimeframe } from '../runtime/timeframe';
import {
  ADDITIVE,
  AND,
  atom,
  COMPARISON,
  EQUALITY,
  failedExport,
  hex,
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
  PINE_DRAW_STYLES,
  PINE_ARROWS,
  PINE_EXTENDS,
  PINE_FUNCTIONS,
  PINE_LINE_STYLES,
  PINE_NOTE_PLACES,
  PINE_PLACES,
  PINE_SIZES,
  PINE_RESERVED,
  PINE_SERIES_STYLES,
  PINE_SHAPES,
  PINE_SOURCES,
  PINE_VALUES,
  type Operand,
} from './pine-names';

interface Scope {
  lines: string[];
  pending: string[];
  indent: number;
}

const BINARY_TEXT: Readonly<Record<string, [string, number]>> = {
  '||': ['or', OR],
  '&&': ['and', AND],
  '==': ['==', EQUALITY],
  '!=': ['!=', EQUALITY],
  '<': ['<', COMPARISON],
  '<=': ['<=', COMPARISON],
  '>': ['>', COMPARISON],
  '>=': ['>=', COMPARISON],
  '+': ['+', ADDITIVE],
  '-': ['-', ADDITIVE],
  '*': ['*', MULTIPLICATIVE],
  '/': ['/', MULTIPLICATIVE],
  '%': ['%', MULTIPLICATIVE],
};

const COLOR_NAMES: ReadonlyMap<number, string> = new Map(
  Object.entries(PALETTE).map(([name, value]) => [value, name]),
);

const colorLiteral = (rgba: number): string => {
  const known = COLOR_NAMES.get(rgba);
  if (known) return `color.${known}`;
  const red = (rgba >>> 24) & 255;
  const green = (rgba >>> 16) & 255;
  const blue = (rgba >>> 8) & 255;
  const alpha = rgba & 255;
  return `#${hex(red)}${hex(green)}${hex(blue)}${alpha === 255 ? '' : hex(alpha)}`.toUpperCase();
};

const numberLiteral = (value: number, isInt: boolean): string => {
  if (isInt || !Number.isInteger(value)) return String(value);
  return value.toFixed(1);
};

const DRAW_LIMITS: readonly (readonly [string, string])[] = [
  ['line', 'max_lines_count'],
  ['box', 'max_boxes_count'],
  ['note', 'max_labels_count'],
];

const number = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : String(value);

class PineEmitter {
  private readonly root: Scope = { lines: [], pending: [], indent: 0 };
  private scope: Scope = this.root;
  private readonly diagnostics: ExportDiagnostic[] = [];
  private readonly emittedFunctions = new Set<number>();
  private temporaries = 0;
  private conditional = 0;
  private frameBlocks = 0;
  private frameText = false;
  private readonly aliases = new Map<string, string>();

  private readonly analysis: Analysis;
  constructor(analysis: Analysis) {
    this.analysis = analysis;
  }

  run(): ExportResult {
    this.scope.lines.push('//@version=6');
    this.scope.lines.push(this.header());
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

  private report(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'error', message, span });
  }

  private warn(code: string, message: string, span: Span): void {
    this.diagnostics.push({ code, severity: 'warning', message, span });
  }

  private header(): string {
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

  private strategyOptions(): string[] {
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

  private drawsShape(shape: string): boolean {
    return this.analysis.outputs.some(
      (plan) =>
        plan.kind === 'draw' &&
        (plan.statement.shape === 'ellipse' ? 'box' : plan.statement.shape) ===
          shape,
    );
  }

  private indentation(): string {
    return '    '.repeat(this.scope.indent);
  }

  private line(text: string): void {
    const indent = this.indentation();
    for (const pending of this.scope.pending) {
      this.scope.lines.push(`${indent}${pending}`);
    }
    this.scope.pending = [];
    this.scope.lines.push(`${indent}${text}`);
  }

  private hoist(text: string): Emitted {
    this.temporaries += 1;
    const name = `_t${this.temporaries}`;
    this.scope.pending.push(`${name} = ${text}`);
    return atom(name);
  }

  private name(raw: string): string {
    const alias = this.aliases.get(raw);
    if (alias) return alias;
    return PINE_RESERVED.has(raw) ? `${raw}_` : raw;
  }

  private emitTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.emitParam(statement.id);
        break;
      case 'declaration':
        this.emitDeclaration(statement, true);
        break;
      case 'anchor':
        this.emitAnchor(statement.name.name);
        break;
      case 'function': {
        const symbol = this.analysis.functions.get(statement.id);
        if (symbol) this.ensureFunction(symbol);
        break;
      }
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
  }

  private emitAnchor(name: string): void {
    const label = quote(name);
    this.line(
      `${this.name(name)}_time = input.time(timestamp(2026, 1, 1, 0, 0), ${label}, confirm=true)`,
    );
    this.line(
      `${this.name(name)}_price = input.price(0.0, ${label}, confirm=true)`,
    );
  }

  private isAnchor(node: Expression): boolean {
    if (node.kind !== 'identifier') return false;
    const resolution = this.analysis.resolutions.get(node.id);
    return (
      resolution?.kind === 'variable' &&
      resolution.symbol.global &&
      this.analysis.anchors.includes(resolution.symbol.name)
    );
  }

  private pointParts(node: Expression): [Emitted, Emitted] | undefined {
    if (node.kind === 'tuple' && node.elements.length === 2) {
      const [first, second] = node.elements;
      if (first && second)
        return [this.expression(first), this.expression(second)];
    }
    if (node.kind === 'identifier' && this.isAnchor(node)) {
      const name = this.name(node.name);
      return [atom(`${name}_time`), atom(`${name}_price`)];
    }
    return undefined;
  }

  private point(node: Expression): [string, string] {
    const direct = this.pointParts(node);
    if (direct) return [direct[0].text, direct[1].text];
    const value = this.expression(node);
    this.temporaries += 1;
    const x = `_t${this.temporaries}`;
    this.temporaries += 1;
    const y = `_t${this.temporaries}`;
    this.scope.pending.push(`[${x}, ${y}] = ${value.text}`);
    return [x, y];
  }

  private emitParam(id: number): void {
    const symbol = this.analysis.declarations.get(id)?.[0];
    const definition = this.analysis.params.find(
      (item) => item.name === symbol?.name,
    );
    if (!symbol || !definition) return;
    this.line(`${this.name(symbol.name)} = ${this.inputCall(definition)}`);
  }

  private inputCall(definition: ParamDefinition): string {
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    const label = quote(definition.label);
    const fallback = definition.defaultValue;
    let base: string;
    switch (definition.kind) {
      case 'int':
        base = `input.int(${String(fallback)}, ${label}`;
        add('minval', number(definition.min));
        add('maxval', number(definition.max));
        add('step', number(definition.step));
        break;
      case 'number':
        base = `input.float(${numberLiteral(Number(fallback), false)}, ${label}`;
        add('minval', number(definition.min));
        add('maxval', number(definition.max));
        add('step', number(definition.step));
        break;
      case 'bool':
        base = `input.bool(${String(fallback)}, ${label}`;
        break;
      case 'color':
        base = `input.color(${colorLiteral(Number(fallback))}, ${label}`;
        break;
      case 'source':
        base = `input.source(${PINE_SOURCES[String(fallback)] ?? 'close'}, ${label}`;
        break;
      case 'choice':
        base = `input.string(${quote(String(fallback))}, ${label}`;
        add(
          'options',
          `[${(definition.options ?? []).map((option) => quote(option)).join(', ')}]`,
        );
        break;
      default:
        base = `input.string(${quote(String(fallback))}, ${label}`;
    }
    if (definition.tooltip) add('tooltip', quote(definition.tooltip));
    if (definition.inline) add('inline', quote(definition.inline));
    if (definition.group) add('group', quote(definition.group));
    return `${base}${options.length > 0 ? `, ${options.join(', ')}` : ''})`;
  }

  private emitDeclaration(
    statement: Statement & { kind: 'declaration' },
    topLevel: boolean,
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const names = symbols.map((symbol) => this.name(symbol.name));
    const target =
      names.length === 1 ? (names[0] ?? '_') : `[${names.join(', ')}]`;
    if (!statement.recurrence) {
      const parts =
        names.length === 2 ? this.pointParts(statement.initializer) : undefined;
      if (parts) {
        this.line(`${names[0] ?? '_'} = ${parts[0].text}`);
        this.line(`${names[1] ?? '_'} = ${parts[1].text}`);
        return;
      }
      const value = this.expression(statement.initializer);
      this.line(`${target} = ${value.text}`);
      return;
    }
    if (!topLevel) return;
    this.conditional += 1;
    const initial = this.expression(statement.initializer);
    const next = this.expression(statement.recurrence);
    this.conditional -= 1;
    this.line(
      `${target} = bar_index == 0 ? ${wrap(initial, TERNARY + 1)} : ${wrap(next, TERNARY + 1)}`,
    );
  }

  private ensureFunction(symbol: FunctionSymbol): void {
    if (this.emittedFunctions.has(symbol.id)) return;
    this.emittedFunctions.add(symbol.id);
    const outer = this.scope;
    const savedConditional = this.conditional;
    this.conditional = 0;
    this.scope = { lines: [], pending: [], indent: 1 };
    const params = symbol.params.map((param) => this.name(param.name));
    this.emitStatements(symbol.declaration.body.statements, true);
    const body = this.scope.lines;
    this.scope = outer;
    this.conditional = savedConditional;
    this.root.lines.push(
      `${this.name(symbol.name)}(${params.join(', ')}) =>`,
      ...body,
      '',
    );
  }

  private emitStatements(
    statements: readonly Statement[],
    valueUsed: boolean,
  ): void {
    statements.forEach((statement, index) => {
      this.emitStatement(
        statement,
        valueUsed && index === statements.length - 1,
      );
    });
  }

  private emitStatement(statement: Statement, isValue: boolean): void {
    switch (statement.kind) {
      case 'declaration':
        this.emitDeclaration(statement, false);
        return;
      case 'assignment':
        this.emitAssignment(statement);
        return;
      case 'expressionStatement':
        this.emitExpressionStatement(statement.expression, isValue);
        return;
      case 'for':
        this.emitFor(statement);
        return;
      case 'forIn':
        this.emitForIn(statement);
        return;
      case 'while':
        this.emitWhile(statement);
        return;
      case 'break':
        this.line('break');
        return;
      case 'continue':
        this.line('continue');
        return;
      case 'return':
        this.emitReturn(statement, isValue);
        return;
      default:
        return;
    }
  }

  private emitReturn(
    statement: Statement & { kind: 'return' },
    isValue: boolean,
  ): void {
    if (!isValue) {
      this.report(
        'E300',
        'Pine functions return their last expression; an early return cannot be exported. Restructure with if/else',
        statement.span,
      );
      return;
    }
    if (statement.value) this.line(this.expression(statement.value).text);
  }

  private emitAssignment(statement: Statement & { kind: 'assignment' }): void {
    const target = statement.target;
    const value = this.expression(statement.value);
    if (target.kind === 'identifier') {
      const operator = statement.operator === '=' ? ':=' : statement.operator;
      this.line(`${this.name(target.name)} ${operator} ${value.text}`);
      return;
    }
    if (target.kind === 'index') {
      const list = this.expression(target.object);
      const index = this.expression(target.index);
      const updated =
        statement.operator === '='
          ? value.text
          : `array.get(${list.text}, ${index.text}) ${statement.operator.slice(0, 1)} ${wrap(value, MULTIPLICATIVE + 1)}`;
      this.line(`array.set(${list.text}, ${index.text}, ${updated})`);
    }
  }

  private emitExpressionStatement(
    expression: Expression,
    isValue: boolean,
  ): void {
    if (expression.kind === 'if' && !isValue) {
      this.emitIfStatement(expression);
      return;
    }
    this.line(this.expression(expression).text);
  }

  private emitIfStatement(node: IfExpression, keyword = 'if'): void {
    const condition = this.expression(node.condition);
    this.line(`${keyword} ${condition.text}`);
    this.emitIndented(node.consequent.statements, false);
    if (!node.otherwise) return;
    if (node.otherwise.kind === 'if') {
      this.emitIfStatement(node.otherwise, 'else if');
      return;
    }
    this.line('else');
    this.emitIndented(node.otherwise.statements, false);
  }

  private emitIndented(
    statements: readonly Statement[],
    valueUsed: boolean,
  ): void {
    this.scope.indent += 1;
    const before = this.scope.lines.length;
    this.emitStatements(statements, valueUsed);
    if (this.scope.lines.length === before) this.line('na');
    this.scope.indent -= 1;
  }

  private emitFor(statement: Statement & { kind: 'for' }): void {
    const variable = this.analysis.declarations.get(statement.id)?.[0];
    const name = this.name(variable?.name ?? statement.variable.name);
    const from = this.expression(statement.from);
    const to = this.expression(statement.to);
    const step = statement.step ? this.expression(statement.step) : undefined;
    this.line(
      `for ${name} = ${from.text} to ${to.text}${step ? ` by ${step.text}` : ''}`,
    );
    this.emitIndented(statement.body.statements, false);
  }

  private emitForIn(statement: Statement & { kind: 'forIn' }): void {
    const iterable = this.expression(statement.iterable);
    const value = this.name(statement.variable.name);
    const index = statement.indexVariable
      ? this.name(statement.indexVariable.name)
      : undefined;
    this.line(
      `for ${index ? `[${index}, ${value}]` : value} in ${iterable.text}`,
    );
    this.emitIndented(statement.body.statements, false);
  }

  private emitWhile(statement: Statement & { kind: 'while' }): void {
    this.line(`while ${this.expression(statement.condition).text}`);
    this.emitIndented(statement.body.statements, false);
  }

  private colorOption(plan: OutputPlan, key = 'color'): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.expression(dynamic).text;
    const value = plan.props[key];
    return typeof value === 'number' ? colorLiteral(value) : undefined;
  }

  private emitDraw(plan: OutputPlan): void {
    const statement = plan.statement;
    const shape = statement.shape ?? 'line';
    const [x1, y1] = statement.subject
      ? this.point(statement.subject)
      : ['na', 'na'];
    const [x2, y2] = statement.target ? this.point(statement.target) : [x1, y1];
    const condition = statement.condition
      ? this.expression(statement.condition).text
      : 'barstate.islast';
    const text = plan.dynamic['text']
      ? this.expression(plan.dynamic['text']).text
      : quote(
          typeof plan.props['text'] === 'string' && plan.props['text'] !== ''
            ? plan.props['text']
            : statement.title
              ? plan.title
              : '',
        );
    const color = this.colorOption(plan);
    const fill = this.colorOption(plan, 'fill');
    const style =
      shape === 'line'
        ? this.lineStyle(plan, statement.span)
        : this.choice(PINE_DRAW_STYLES, plan, 'style');
    const width = this.numberProp(plan, 'width');
    const extension = this.choice(PINE_EXTENDS, plan, 'extend');
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    let call: string;
    if (shape === 'line') {
      add('xloc', 'xloc.bar_time');
      add('extend', extension);
      add('color', color);
      add('style', style);
      add('width', width);
      call = `line.new(${x1}, ${y1}, ${x2}, ${y2}${tail(options)})`;
    } else if (shape === 'box' || shape === 'ellipse') {
      if (shape === 'ellipse') {
        this.warn(
          'W100',
          'Pine has no ellipse; a box with the same corners is drawn',
          statement.span,
        );
      }
      add('xloc', 'xloc.bar_time');
      add('extend', extension);
      add('border_color', color);
      add('border_style', style);
      add('border_width', width);
      add('bgcolor', fill);
      call = `box.new(math.min(${x1}, ${x2}), math.max(${y1}, ${y2}), math.max(${x1}, ${x2}), math.min(${y1}, ${y2})${tail(options)})`;
    } else {
      add('xloc', 'xloc.bar_time');
      add('style', this.choice(PINE_NOTE_PLACES, plan, 'place'));
      add('color', fill ?? colorLiteral(0x00000000));
      add('textcolor', color ?? colorLiteral(0xd1d4dcff));
      add('size', this.choice(PINE_SIZES, plan, 'size'));
      call = `label.new(${x1}, ${y1}, ${text}${tail(options)})`;
    }
    this.line(`if ${condition}`);
    this.scope.indent += 1;
    this.line(call);
    this.scope.indent -= 1;
  }

  private lineStyle(plan: OutputPlan, span: Span): string | undefined {
    const arrow = plan.props['arrow'];
    const arrowed = typeof arrow === 'string' && arrow !== 'none';
    if (plan.dynamic['arrow'] !== undefined) {
      this.warn(
        'W100',
        'Pine takes an arrow as a constant; the arrow is dropped',
        span,
      );
    }
    if (!arrowed) return this.choice(PINE_DRAW_STYLES, plan, 'style');
    const written = plan.props['style'];
    if (
      plan.dynamic['style'] !== undefined ||
      (typeof written === 'string' && written !== 'solid')
    ) {
      this.warn(
        'W100',
        'A Pine arrow line is always solid; the dash style is dropped',
        span,
      );
    }
    return PINE_ARROWS[arrow];
  }

  private amount(plan: OutputPlan, key: string): string | undefined {
    const node = plan.dynamic[key];
    if (node) return this.expression(node).text;
    const value = plan.props[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? numberText(value)
      : undefined;
  }

  private emitOrder(plan: OutputPlan): void {
    const statement = plan.statement;
    const condition = statement.condition
      ? this.expression(statement.condition)
      : atom('false');
    const label = quote(plan.title);
    const span = statement.span;
    if (this.amount(plan, 'trail') !== undefined) {
      this.report(
        'E120',
        'A trailing stop has no safe Pine equivalent yet. Use a stop level instead',
        span,
      );
    }
    if (plan.kind === 'cancel') {
      const labels = this.analysis.outputs
        .filter(
          (item) =>
            item.kind === 'enter' &&
            this.restingEntry(item) &&
            (!statement.side || item.statement.side === statement.side),
        )
        .map((item) => quote(item.title));
      if (labels.length === 0) return;
      this.line(`if ${condition.text}`);
      this.scope.indent += 1;
      for (const entry of labels) this.line(`strategy.cancel(${entry})`);
      this.scope.indent -= 1;
      return;
    }
    if (plan.kind === 'exit') {
      if (this.amount(plan, 'size') !== undefined) {
        this.report(
          'E121',
          'Closing part of a position cannot be exported to Pine yet',
          span,
        );
      }
      const held =
        statement.side === 'long'
          ? ' and strategy.position_size > 0'
          : statement.side === 'short'
            ? ' and strategy.position_size < 0'
            : '';
      this.line(`if ${wrap(condition, AND + 1)}${held}`);
      this.scope.indent += 1;
      this.line(`strategy.close_all(comment=${label})`);
      this.scope.indent -= 1;
      return;
    }
    const direction =
      statement.side === 'short' ? 'strategy.short' : 'strategy.long';
    const settings = this.analysis.script.strategy;
    const size = this.amount(plan, 'size');
    let quantity = '';
    if (size !== undefined && settings) {
      const text =
        settings.sizing === 'percent'
          ? `strategy.equity * ${size} / 100 / close`
          : settings.sizing === 'units'
            ? size
            : `${size} / close`;
      quantity = `, qty=${text}`;
    }
    const limit = this.amount(plan, 'limit');
    const trigger = this.amount(plan, 'trigger');
    const resting = limit !== undefined || trigger !== undefined;
    const placed = [
      limit === undefined ? '' : `, limit=${limit}`,
      trigger === undefined ? '' : `, stop=${trigger}`,
    ].join('');
    const marker = `nk_order_${plan.id}`;
    if (resting) this.line(`var int ${marker} = na`);
    this.line(`if ${condition.text}`);
    this.scope.indent += 1;
    this.line(`strategy.entry(${label}, ${direction}${quantity}${placed})`);
    if (resting) this.line(`${marker} := bar_index`);
    const stop = this.amount(plan, 'stop');
    const target = this.amount(plan, 'target');
    if (stop !== undefined || target !== undefined) {
      const levels = [
        stop === undefined ? '' : `, stop=${stop}`,
        target === undefined ? '' : `, limit=${target}`,
      ].join('');
      this.line(
        `strategy.exit(${quote(`${plan.title} exit`)}, ${label}${levels})`,
      );
    }
    this.scope.indent -= 1;
    if (resting) {
      const expire = Math.max(1, Math.trunc(Number(plan.props.expire)) || 1);
      this.line(`if not na(${marker}) and bar_index - ${marker} >= ${expire}`);
      this.scope.indent += 1;
      this.line(`strategy.cancel(${label})`);
      this.line(`${marker} := na`);
      this.scope.indent -= 1;
    }
  }

  private restingEntry(plan: OutputPlan): boolean {
    return (
      this.amount(plan, 'limit') !== undefined ||
      this.amount(plan, 'trigger') !== undefined
    );
  }

  private emitOutput(plan: OutputPlan): void {
    if (plan.kind === 'draw') {
      this.emitDraw(plan);
      return;
    }
    if (
      plan.kind === 'enter' ||
      plan.kind === 'exit' ||
      plan.kind === 'cancel'
    ) {
      this.emitOrder(plan);
      return;
    }
    const statement = plan.statement;
    const title = quote(plan.title);
    const subject = statement.subject
      ? this.expression(statement.subject)
      : undefined;
    const target = statement.target
      ? this.expression(statement.target)
      : undefined;
    const condition = statement.condition
      ? this.expression(statement.condition)
      : undefined;
    const color = this.colorOption(plan);
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    switch (plan.kind) {
      case 'show': {
        add('title', title);
        add('color', color);
        add('linewidth', this.numberProp(plan, 'width'));
        add('style', this.mapped(PINE_SERIES_STYLES, plan, 'style'));
        add('offset', this.numberProp(plan, 'offset'));
        this.line(`plot(${wrapArg(subject)}${tail(options)})`);
        return;
      }
      case 'level': {
        this.emitLevel(plan, subject, title, color);
        return;
      }
      case 'fill': {
        this.temporaries += 1;
        const first = `_p${this.temporaries}`;
        this.temporaries += 1;
        const second = `_p${this.temporaries}`;
        this.line(
          `${first} = plot(${wrapArg(subject)}, display=display.none, editable=false)`,
        );
        this.line(
          `${second} = plot(${wrapArg(target)}, display=display.none, editable=false)`,
        );
        add('title', title);
        add('color', color);
        this.line(`fill(${first}, ${second}${tail(options)})`);
        return;
      }
      case 'shade': {
        const fallback = colorLiteral(0x787b8626);
        this.line(
          `bgcolor(${wrapArg(condition)} ? ${color ?? fallback} : na, title=${title})`,
        );
        return;
      }
      case 'mark': {
        add('title', title);
        add('style', this.mapped(PINE_SHAPES, plan, 'shape') ?? 'shape.circle');
        add(
          'location',
          this.mapped(PINE_PLACES, plan, 'place') ?? 'location.abovebar',
        );
        add('color', color);
        const size = plan.props['size'];
        add('size', typeof size === 'string' ? `size.${size}` : undefined);
        const text = plan.props['text'];
        add(
          'text',
          typeof text === 'string' && text !== '' ? quote(text) : undefined,
        );
        add('textcolor', this.colorOption(plan, 'textColor'));
        this.line(`plotshape(${wrapArg(condition)}${tail(options)})`);
        return;
      }
      default: {
        const dynamic = plan.dynamic['message'];
        if (dynamic) {
          this.line(`if ${wrapArg(condition)}`);
          this.scope.indent += 1;
          this.line(
            `alert(${this.expression(dynamic).text}, alert.freq_once_per_bar_close)`,
          );
          this.scope.indent -= 1;
          return;
        }
        const written = plan.props['message'];
        const message =
          typeof written === 'string' && written !== ''
            ? quote(written)
            : title;
        this.line(
          `alertcondition(${wrapArg(condition)}, title=${title}, message=${message})`,
        );
      }
    }
  }

  private emitLevel(
    plan: OutputPlan,
    subject: Emitted | undefined,
    title: string,
    color: string | undefined,
  ): void {
    const node = plan.statement.subject;
    const info = node ? this.analysis.info.get(node.id) : undefined;
    if (info && (info.qualifier === 'run' || info.qualifier === 'bar')) {
      this.report(
        'E200',
        'Pine only draws a level at a price that is a constant or a param',
        node?.span ?? plan.statement.span,
      );
    }
    const options = [`title=${title}`];
    if (color) options.push(`color=${color}`);
    const style = this.mapped(PINE_LINE_STYLES, plan, 'style');
    if (style) options.push(`linestyle=${style}`);
    const width = this.numberProp(plan, 'width');
    if (width) options.push(`linewidth=${width}`);
    this.line(`hline(${wrapArg(subject)}, ${options.join(', ')})`);
  }

  private numberProp(plan: OutputPlan, key: string): string | undefined {
    const value = plan.props[key];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic[key];
    return dynamic ? this.expression(dynamic).text : undefined;
  }

  private choice(
    table: Readonly<Record<string, string>>,
    plan: OutputPlan,
    key: string,
  ): string | undefined {
    const node = plan.dynamic[key];
    if (!node) return this.mapped(table, plan, key);
    const chosen = wrap(this.expression(node), COMPARISON + 1);
    const entries = Object.entries(table);
    const fallback = entries[0]?.[1] ?? 'na';
    return entries
      .slice(1)
      .reduceRight(
        (otherwise, [word, value]) =>
          `${chosen} == ${quote(word)} ? ${value} : ${otherwise}`,
        fallback,
      );
  }

  private mapped(
    table: Readonly<Record<string, string>>,
    plan: OutputPlan,
    key: string,
  ): string | undefined {
    const value = plan.props[key];
    return typeof value === 'string' ? table[value] : undefined;
  }

  private expression(node: Expression): Emitted {
    switch (node.kind) {
      case 'number':
        return atom(numberLiteral(node.value, node.isInt));
      case 'string':
        return atom(quote(node.value));
      case 'bool':
        return atom(String(node.value));
      case 'none':
        return atom('na');
      case 'color':
        return atom(colorLiteral(node.rgba));
      case 'identifier':
      case 'member':
        return this.reference(node);
      case 'unary': {
        const operand = this.expression(node.operand);
        const text = wrap(operand, UNARY);
        return {
          text:
            node.operator === '!' ? `not ${text}` : `${node.operator}${text}`,
          precedence: UNARY,
        };
      }
      case 'binary':
        return this.binary(node);
      case 'call':
        return this.call(node);
      case 'index': {
        const list = this.expression(node.object);
        const index = this.expression(node.index);
        return atom(`array.get(${list.text}, ${index.text})`);
      }
      case 'history':
        return this.history(node);
      case 'if':
        return this.conditionalValue(node);
      case 'on':
        return this.onBlock(node);
      case 'array': {
        const items = node.elements.map((item) => this.expression(item).text);
        return atom(`array.from(${items.join(', ')})`);
      }
      default: {
        const items = node.elements.map((item) => this.expression(item).text);
        return atom(`[${items.join(', ')}]`);
      }
    }
  }

  private reference(node: Expression): Emitted {
    const resolution = this.analysis.resolutions.get(node.id);
    if (resolution?.kind === 'variable') {
      if (this.isAnchor(node)) {
        this.report(
          'E202',
          'Pine only takes an anchor as a point of a drawing or in a destructuring let',
          node.span,
        );
      }
      return atom(this.name(resolution.symbol.name));
    }
    if (resolution?.kind === 'value') {
      const spec = resolution.spec;
      if (spec.category === 'color') return atom(`color.${spec.name}`);
      const mapped = PINE_VALUES[spec.name];
      if (mapped === undefined) {
        this.report('E100', `'${spec.name}' has no Pine equivalent`, node.span);
        return atom('na');
      }
      return atom(mapped);
    }
    return atom('na');
  }

  private binary(node: Expression & { kind: 'binary' }): Emitted {
    const lazy = node.operator === '&&' || node.operator === '||';
    const left = this.expression(node.left);
    if (lazy) this.conditional += 1;
    const right = this.expression(node.right);
    if (lazy) this.conditional -= 1;
    if (node.operator === '??') return atom(`nz(${left.text}, ${right.text})`);
    const entry = BINARY_TEXT[node.operator];
    if (!entry) return atom('na');
    const [symbol, precedence] = entry;
    const textual =
      node.operator === '+' &&
      isPrimitive(
        this.analysis.info.get(node.id)?.type ?? { kind: 'any' },
        'text',
      );
    const render = (
      operand: Expression,
      item: Emitted,
      minimum: number,
    ): string =>
      textual && !this.isText(operand)
        ? `str.tostring(${item.text})`
        : wrap(item, minimum);
    return {
      text: `${render(node.left, left, precedence)} ${symbol} ${render(node.right, right, precedence + 1)}`,
      precedence,
    };
  }

  private isText(node: Expression): boolean {
    const type = this.analysis.info.get(node.id)?.type;
    return type !== undefined && isPrimitive(type, 'text');
  }

  private call(node: CallExpression): Emitted {
    const info = this.analysis.calls.get(node.id);
    if (!info) return atom('na');
    const operand = (expression: Expression | undefined): Operand | undefined =>
      expression
        ? { text: this.expression(expression).text, node: expression }
        : undefined;
    if (info.callee.kind === 'function') {
      const symbol = info.callee.symbol;
      this.ensureFunction(symbol);
      const args = symbol.params.map((_param, index) => {
        const expression =
          info.args[index] ?? symbol.declaration.params[index]?.defaultValue;
        return expression ? this.expression(expression).text : 'na';
      });
      const text = `${this.name(symbol.name)}(${args.join(', ')})`;
      return this.settle(symbol.stateful, text);
    }
    if (info.callee.kind !== 'builtin') return atom('na');
    const spec = info.callee.spec;
    const translate = PINE_FUNCTIONS[spec.name];
    if (!translate) {
      this.report('E100', `'${spec.name}' has no Pine equivalent`, node.span);
      return atom('na');
    }
    const args = info.args.map(operand);
    const rest = info.rest.flatMap((item) => operand(item) ?? []);
    return this.settle(spec.stateful, translate(args, rest));
  }

  private settle(stateful: boolean, text: string): Emitted {
    if (stateful && this.conditional > 0) return this.hoist(text);
    return atom(text);
  }

  private history(node: Expression & { kind: 'history' }): Emitted {
    const subject = node.object;
    const object = this.expression(subject);
    const offset = node.offset ? this.expression(node.offset).text : '1';
    const direct =
      subject.kind === 'identifier' ||
      subject.kind === 'member' ||
      subject.kind === 'call';
    const target = direct ? object : this.hoist(object.text);
    return atom(`${target.text}[${offset}]`);
  }

  private pineTimeframe(node: Expression): string {
    if (node.kind === 'string') {
      const found = parseTimeframe(node.value);
      if (found) return quote(pineFrame(found.text));
    }
    this.frameText = true;
    return `nk_timeframe(${this.expression(node).text})`;
  }

  private onBlock(node: OnExpression): Emitted {
    this.frameBlocks += 1;
    const label = `nk_on_${this.frameBlocks}`;
    const timeframe = this.pineTimeframe(node.timeframe);
    const statements = node.body.statements;
    const last = statements[statements.length - 1];
    const declarations = statements.filter(
      (statement) => statement.kind === 'declaration',
    );
    const saved = {
      scope: this.scope,
      conditional: this.conditional,
      aliases: new Map(this.aliases),
    };
    for (const statement of declarations) {
      const symbols = this.analysis.declarations.get(statement.id) ?? [];
      for (const symbol of symbols) {
        this.aliases.set(symbol.name, `${symbol.name}_${label}`);
      }
    }
    this.conditional = 0;
    this.scope = { lines: [], pending: [], indent: 1 };
    for (const statement of declarations) {
      if (statement.kind === 'declaration')
        this.emitDeclaration(statement, true);
    }
    const shift = node.live ? '' : '[1]';
    const value =
      last?.kind === 'expressionStatement' ? last.expression : undefined;
    const type = this.analysis.info.get(node.id)?.type;
    const shifted = (item: Emitted): string => {
      const target = item.precedence >= 10 ? item : this.hoist(item.text);
      return `${target.text}${shift}`;
    };
    if (value?.kind === 'tuple') {
      const items = value.elements.map((element) =>
        shifted(this.expression(element)),
      );
      this.line(`[${items.join(', ')}]`);
    } else if (value && type?.kind === 'tuple') {
      const names = type.elements.map((_, index) => `${label}_${index}`);
      this.line(`[${names.join(', ')}] = ${this.expression(value).text}`);
      this.line(`[${names.map((name) => `${name}${shift}`).join(', ')}]`);
    } else if (value) {
      this.line(shifted(this.expression(value)));
    }
    const body = this.scope.lines;
    this.scope = saved.scope;
    this.conditional = saved.conditional;
    this.aliases.clear();
    for (const [key, alias] of saved.aliases) this.aliases.set(key, alias);
    this.root.lines.push(`${label}() =>`, ...body, '');
    if (node.live) {
      this.warn(
        'W110',
        'Pine shows the developing value of a live on block only in real time. On past bars it shows the value of the completed bar',
        node.span,
      );
    }
    this.guardTimeframe(timeframe);
    const lookahead = node.live ? '' : ', lookahead = barmerge.lookahead_on';
    return this.settle(
      true,
      `request.security(syminfo.tickerid, ${timeframe}, ${label}()${lookahead})`,
    );
  }

  private guardTimeframe(timeframe: string): void {
    this.scope.pending.push(
      `if timeframe.in_seconds() > timeframe.in_seconds(${timeframe})`,
      '    runtime.error("An on block needs the chart timeframe or a higher one")',
    );
  }

  private conditionalValue(node: IfExpression): Emitted {
    const chain = this.ternaryChain(node);
    if (chain) return chain;
    return this.hoistIf(node);
  }

  private ternaryChain(node: IfExpression): Emitted | undefined {
    const consequent = this.single(node.consequent);
    const otherwise = node.otherwise
      ? node.otherwise.kind === 'block'
        ? this.single(node.otherwise)
        : undefined
      : undefined;
    if (!consequent) return undefined;
    if (node.otherwise?.kind === 'if') {
      const condition = this.expression(node.condition);
      this.conditional += 1;
      const whenTrue = this.expression(consequent);
      const nested = this.ternaryChain(node.otherwise);
      this.conditional -= 1;
      if (!nested) return undefined;
      return {
        text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(nested, TERNARY)}`,
        precedence: TERNARY,
      };
    }
    if (node.otherwise && !otherwise) return undefined;
    const condition = this.expression(node.condition);
    this.conditional += 1;
    const whenTrue = this.expression(consequent);
    const whenFalse = otherwise ? this.expression(otherwise) : atom('na');
    this.conditional -= 1;
    return {
      text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(whenFalse, TERNARY + 1)}`,
      precedence: TERNARY,
    };
  }

  private single(block: Block): Expression | undefined {
    const only = block.statements[0];
    return block.statements.length === 1 && only?.kind === 'expressionStatement'
      ? only.expression
      : undefined;
  }

  private hoistIf(node: IfExpression): Emitted {
    this.temporaries += 1;
    const name = `_t${this.temporaries}`;
    const outer = this.scope;
    const condition = this.expression(node.condition);
    const captured = (statements: readonly Statement[]): string[] => {
      this.scope = { lines: [], pending: [], indent: 1 };
      this.emitStatements(statements, true);
      if (this.scope.lines.length === 0) this.line('na');
      const lines = this.scope.lines;
      this.scope = outer;
      return lines;
    };
    const lines = [
      `${name} = if ${condition.text}`,
      ...captured(node.consequent.statements),
    ];
    let branch = node.otherwise;
    while (branch?.kind === 'if') {
      lines.push(`else if ${this.expression(branch.condition).text}`);
      lines.push(...captured(branch.consequent.statements));
      branch = branch.otherwise;
    }
    if (branch?.kind === 'block') {
      lines.push('else', ...captured(branch.statements));
    }
    this.scope.pending.push(...lines);
    return atom(name);
  }
}

const numberText = (value: number): string =>
  Number.isInteger(value) ? value.toFixed(1) : String(value);

const pineFrame = (text: string): string => {
  const found = parseTimeframe(text);
  if (!found) return text;
  const count = Number(text.slice(0, -1));
  const unit = text.slice(-1);
  if (found.months > 0) return `${count}M`;
  if (unit === 's') return `${count}S`;
  if (unit === 'm') return `${count}`;
  if (unit === 'H' || unit === 'h') return `${count * 60}`;
  if (unit === 'D' || unit === 'd') return `${count}D`;
  return `${count}W`;
};

const TIMEFRAME_FUNCTION = [
  'nk_timeframe(string value) =>',
  '    int size = str.length(value)',
  '    string unit = str.substring(value, size - 1)',
  '    string count = str.substring(value, 0, size - 1)',
  '    unit == "s" ? count + "S" : unit == "m" ? count : unit == "H" or unit == "h" ? str.tostring(int(str.tonumber(count)) * 60) : unit == "D" or unit == "d" ? count + "D" : unit == "W" or unit == "w" ? count + "W" : count + "M"',
  '',
];

const wrapArg = (item: Emitted | undefined): string => item?.text ?? 'na';

const tail = (options: readonly string[]): string =>
  options.length > 0 ? `, ${options.join(', ')}` : '';

export const exportPine = (analysis: Analysis): ExportResult => {
  const failed = analysis.diagnostics.some((item) => item.severity === 'error');
  if (failed) return failedExport(analysis.program.span);
  return new PineEmitter(analysis).run();
};
