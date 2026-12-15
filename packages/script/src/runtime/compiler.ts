import type {
  Analysis,
  FunctionSymbol,
  OutputPlan,
  VariableSymbol,
} from '../semantic/symbols';
import { isPrimitive } from '../semantic/types';
import { readSource } from '../stdlib/market';
import { formatValue } from '../stdlib/text';
import type {
  Assignment,
  Block,
  CallExpression,
  Expression,
  HistoryExpression,
  IfExpression,
  OnExpression,
  Statement,
} from '../syntax/ast';
import { isEffectFree } from '../syntax/purity';
import type { CallContext, Impl, Runtime } from './context';
import { confirmedReader, liveReader, type FrameReader } from './frame-eval';
import { createFrameView, type FrameView } from './frames';
import { createOutputs, type OutputRuntime } from './output-runtime';
import { parseTimeframe, type Timeframe } from './timeframe';
import { isMissing, MISSING, toNumber, type Candle, type Value } from './value';

const NORMAL = 0;
const BREAK = 1;
const CONTINUE = 2;
const RETURN = 3;

interface Frame {
  slots: Value[];
  flow: number;
  result: Value;
}

type Eval = (frame: Frame) => Value;

interface Unit {
  slots: Map<number, number>;
  count: number;
}

export class ScriptRuntimeError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface CompiledScript {
  step(bar: number): void;
  restep(bar: number): void;
  value(): Value;
  outputs: OutputRuntime;
}

interface InnerProgram {
  statements: readonly Statement[];
  result: Expression;
  rewindable: boolean;
}

interface Site {
  create: () => Impl;
  impl: Impl;
  log: Value[][];
  last: number;
  stale: boolean;
}

export interface CompileOptions {
  maxLoopIterations: number;
}

const newFrame = (count: number): Frame => ({
  slots: Array.from({ length: count }, () => undefined),
  flow: NORMAL,
  result: undefined,
});

const textOf = (value: Value): string =>
  typeof value === 'string' ? value : formatValue(value);

class Compiler {
  private readonly globalUnit: Unit = { slots: new Map(), count: 0 };
  private readonly globals: Frame;
  private readonly history = new Map<number, Value[]>();
  private readonly historySymbols: { symbol: VariableSymbol; slot: number }[] =
    [];
  private readonly context: { bar: number; runtime: Runtime };
  private readonly outputs: OutputRuntime;

  private readonly analysis: Analysis;
  private readonly runtime: Runtime;
  private readonly options: CompileOptions;
  private readonly inner: InnerProgram | undefined;
  private readonly views = new Map<string, FrameView>();
  private readonly sites: Site[] = [];
  private result: Value;
  constructor(
    analysis: Analysis,
    runtime: Runtime,
    options: CompileOptions,
    inner?: InnerProgram,
  ) {
    this.analysis = analysis;
    this.runtime = runtime;
    this.options = options;
    this.inner = inner;
    this.context = { bar: 0, runtime };
    this.globals = newFrame(0);
    this.outputs = createOutputs(
      inner ? [] : analysis.outputs,
      runtime.candles.length,
    );
  }

  compile(): CompiledScript {
    const steps = this.compileTopLevel();
    const result = this.inner
      ? this.expression(this.inner.result, this.globalUnit)
      : undefined;
    this.globals.slots = Array.from(
      { length: this.globalUnit.count },
      () => undefined,
    );
    const step = (bar: number): void => {
      this.context.bar = bar;
      this.globals.flow = NORMAL;
      for (const item of steps) item(this.globals);
      if (result) this.result = result(this.globals);
      for (const { symbol, slot } of this.historySymbols) {
        this.recordHistory(symbol.id, bar, this.globals.slots[slot]);
      }
    };
    return {
      outputs: this.outputs,
      value: () => this.result,
      step,
      restep: (bar) => {
        this.rewind(bar);
        step(bar);
      },
    };
  }

  private rewind(bar: number): void {
    for (const site of this.sites) {
      if (site.last < bar) continue;
      site.stale = true;
      if (site.log.length > bar) site.log.length = bar;
    }
  }

  private rebuild(site: Site, bar: number): void {
    site.impl = site.create();
    const saved = this.context.bar;
    for (let index = 0; index < bar; index += 1) {
      const values = site.log[index];
      if (!values) continue;
      this.context.bar = index;
      site.impl(values, this.context);
    }
    this.context.bar = saved;
    site.stale = false;
    if (site.log.length > bar) site.log.length = bar;
  }

  private replayable(create: () => Impl, args: (Eval | undefined)[]): Eval {
    const site: Site = {
      create,
      impl: create(),
      log: [],
      last: -1,
      stale: false,
    };
    this.sites.push(site);
    return (frame) => {
      const values = args.map((argument) => argument?.(frame));
      const bar = this.context.bar;
      if (site.stale || site.last >= bar) this.rebuild(site, bar);
      site.log[bar] = values;
      site.last = bar;
      return site.impl(values, this.callContext());
    };
  }

  private recordHistory(id: number, bar: number, value: Value): void {
    let series = this.history.get(id);
    if (!series) {
      series = [];
      this.history.set(id, series);
    }
    series[bar] = value;
  }

  private slotOf(symbol: VariableSymbol, unit: Unit): number {
    const existing = unit.slots.get(symbol.id);
    if (existing !== undefined) return existing;
    const slot = unit.count++;
    unit.slots.set(symbol.id, slot);
    return slot;
  }

  private compileTopLevel(): ((frame: Frame) => void)[] {
    const steps: ((frame: Frame) => void)[] = [];
    const body = this.inner?.statements ?? this.analysis.program.body;
    for (const statement of body) {
      const step = this.compileTopLevelStatement(statement);
      if (step) steps.push(step);
    }
    return steps;
  }

  private compileTopLevelStatement(
    statement: Statement,
  ): ((frame: Frame) => void) | undefined {
    const unit = this.globalUnit;
    switch (statement.kind) {
      case 'param':
        return this.compileParam(statement.id, statement.name.name);
      case 'declaration':
        return this.compileDeclaration(statement, unit, true);
      case 'anchor':
        return this.compileAnchor(statement.id, statement.name.name);
      case 'output': {
        const plan = this.analysis.outputs.find(
          (item) => item.statement === statement,
        );
        return plan ? this.compileOutput(plan, unit) : undefined;
      }
      default:
        return undefined;
    }
  }

  private compileParam(
    id: number,
    name: string,
  ): ((frame: Frame) => void) | undefined {
    const symbol = this.analysis.declarations.get(id)?.[0];
    if (!symbol) return undefined;
    const slot = this.slotOf(symbol, this.globalUnit);
    this.trackHistory(symbol, slot);
    const definition = this.analysis.params.find((item) => item.name === name);
    return (frame) => {
      const value = this.runtime.params[name] ?? definition?.defaultValue;
      frame.slots[slot] =
        definition?.kind === 'source' && typeof value === 'string'
          ? readSource(value, this.callContext())
          : value;
    };
  }

  private compileAnchor(
    id: number,
    name: string,
  ): ((frame: Frame) => void) | undefined {
    const symbol = this.analysis.declarations.get(id)?.[0];
    if (!symbol) return undefined;
    const slot = this.slotOf(symbol, this.globalUnit);
    this.trackHistory(symbol, slot);
    return (frame) => {
      const point = this.runtime.anchors[name];
      frame.slots[slot] = point ? [point[0], point[1]] : [MISSING, MISSING];
    };
  }

  private trackHistory(symbol: VariableSymbol, slot: number): void {
    if (symbol.history) this.historySymbols.push({ symbol, slot });
  }

  private callContext(): CallContext {
    return this.context;
  }

  private compileDeclaration(
    statement: Statement & { kind: 'declaration' },
    unit: Unit,
    topLevel: boolean,
  ): (frame: Frame) => void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const slots = symbols.map((symbol) => this.slotOf(symbol, unit));
    if (topLevel) {
      symbols.forEach((symbol, index) => {
        const slot = slots[index];
        if (slot !== undefined) this.trackHistory(symbol, slot);
      });
    }
    const initializer = this.expression(statement.initializer, unit);
    const recurrence = statement.recurrence
      ? this.expression(statement.recurrence, unit)
      : undefined;
    const single = statement.pattern.kind === 'identifier';
    return (frame) => {
      const first = !recurrence || this.context.bar === 0;
      const value = first ? initializer(frame) : recurrence(frame);
      if (single) {
        frame.slots[slots[0] ?? 0] = value;
        return;
      }
      const parts = Array.isArray(value) ? value : [];
      slots.forEach((slot, index) => {
        frame.slots[slot] = parts[index] ?? MISSING;
      });
    };
  }

  private compileOutput(plan: OutputPlan, unit: Unit): (frame: Frame) => void {
    const handle = this.outputs.handle(plan.id);
    const dynamic = (key: string): Eval | undefined => {
      const node = plan.dynamic[key];
      return node ? this.expression(node, unit) : undefined;
    };
    const statement = plan.statement;
    const subject = statement.subject
      ? this.expression(statement.subject, unit)
      : undefined;
    const target = statement.target
      ? this.expression(statement.target, unit)
      : undefined;
    const condition = statement.condition
      ? this.expression(statement.condition, unit)
      : undefined;
    const color = dynamic('color');
    const extras = Object.keys(plan.dynamic)
      .filter((key) => key !== 'color')
      .map((key) => ({ key, evaluate: dynamic(key) }));
    return (frame) => {
      const extra: Record<string, Value> = {};
      for (const { key, evaluate } of extras) extra[key] = evaluate?.(frame);
      handle.step({
        bar: this.context.bar,
        subject: subject?.(frame),
        target: target?.(frame),
        condition: condition ? condition(frame) === true : undefined,
        color: color?.(frame),
        extra,
      });
    };
  }

  private expression(node: Expression, unit: Unit): Eval {
    switch (node.kind) {
      case 'number':
      case 'string':
      case 'bool': {
        const value = node.value;
        return () => value;
      }
      case 'color': {
        const value = node.rgba;
        return () => value;
      }
      case 'none':
        return () => MISSING;
      case 'identifier':
      case 'member':
        return this.reference(node, unit);
      case 'unary':
        return this.unary(node.operator, this.expression(node.operand, unit));
      case 'binary':
        return this.binary(
          node.operator,
          this.expression(node.left, unit),
          this.expression(node.right, unit),
          this.everyBar(node.right),
        );
      case 'call':
        return this.call(node, unit);
      case 'index': {
        const object = this.expression(node.object, unit);
        const index = this.expression(node.index, unit);
        return (frame) => {
          const list = object(frame);
          const position = toNumber(index(frame));
          return Array.isArray(list) ? (list[position] ?? MISSING) : MISSING;
        };
      }
      case 'history':
        return this.historyRead(node, unit);
      case 'if':
        return this.conditional(node, unit);
      case 'on':
        return this.onBlock(node, unit);
      case 'array': {
        const elements = node.elements.map((element) =>
          this.expression(element, unit),
        );
        return (frame) => elements.map((element) => element(frame));
      }
      default: {
        const elements = node.elements.map((element) =>
          this.expression(element, unit),
        );
        return (frame) => elements.map((element) => element(frame));
      }
    }
  }

  private reference(node: Expression, unit: Unit): Eval {
    const resolution = this.analysis.resolutions.get(node.id);
    if (resolution?.kind === 'variable') {
      const symbol = resolution.symbol;
      if (unit.slots.has(symbol.id) || !this.globalUnit.slots.has(symbol.id)) {
        const slot = this.slotOf(symbol, unit);
        return (frame) => frame.slots[slot];
      }
      const slot = this.slotOf(symbol, this.globalUnit);
      return () => this.globals.slots[slot];
    }
    if (resolution?.kind === 'value') {
      const spec = resolution.spec;
      return () => spec.read(this.callContext());
    }
    return () => MISSING;
  }

  private unary(operator: string, operand: Eval): Eval {
    if (operator === '!') return (frame) => operand(frame) !== true;
    if (operator === '-') return (frame) => -toNumber(operand(frame));
    return (frame) => toNumber(operand(frame));
  }

  private binary(
    operator: string,
    left: Eval,
    right: Eval,
    eager = false,
  ): Eval {
    switch (operator) {
      case '&&':
        if (eager) {
          return (frame) => {
            const first = left(frame) === true;
            const second = right(frame) === true;
            return first && second;
          };
        }
        return (frame) => left(frame) === true && right(frame) === true;
      case '||':
        if (eager) {
          return (frame) => {
            const first = left(frame) === true;
            const second = right(frame) === true;
            return first || second;
          };
        }
        return (frame) => left(frame) === true || right(frame) === true;
      case '??':
        if (eager) {
          return (frame) => {
            const value = left(frame);
            const fallback = right(frame);
            return isMissing(value) ? fallback : value;
          };
        }
        return (frame) => {
          const value = left(frame);
          return isMissing(value) ? right(frame) : value;
        };
      case '==':
        return (frame) => left(frame) === right(frame);
      case '!=':
        return (frame) => left(frame) !== right(frame);
      case '+':
        return (frame) => {
          const a = left(frame);
          const b = right(frame);
          if (typeof a === 'string' || typeof b === 'string')
            return textOf(a) + textOf(b);
          return toNumber(a) + toNumber(b);
        };
      default:
        return this.arithmetic(operator, left, right);
    }
  }

  private arithmetic(operator: string, left: Eval, right: Eval): Eval {
    const operation = ARITHMETIC[operator];
    if (!operation) return () => MISSING;
    return (frame) => operation(toNumber(left(frame)), toNumber(right(frame)));
  }

  private onBlock(node: OnExpression, unit: Unit): Eval {
    const timeframe = this.expression(node.timeframe, unit);
    const type = this.analysis.info.get(node.id)?.type;
    const arity = type?.kind === 'tuple' ? type.elements.length : 0;
    const program = this.innerProgram(node);
    let reader: FrameReader | undefined;
    let chosen: string | undefined;
    return (frame) => {
      const text = timeframe(frame);
      if (!reader || chosen !== text) {
        const found = this.resolveTimeframe(text);
        const view = this.frameView(found);
        const create = (candles: readonly Candle[]): CompiledScript =>
          new Compiler(
            this.analysis,
            {
              ...this.runtime,
              candles,
              symbol: {
                ...this.runtime.symbol,
                timeframeSeconds: found.seconds,
              },
              lastBarConfirmed: true,
              frames: {},
            },
            this.options,
            program,
          ).compile();
        reader = node.live
          ? liveReader(view, create, arity)
          : confirmedReader(view, create, arity);
        chosen = typeof text === 'string' ? text : undefined;
      }
      return reader(this.context.bar);
    };
  }

  private innerProgram(node: OnExpression): InnerProgram {
    const prelude = this.analysis.program.body.filter((statement) => {
      if (statement.span.end > node.span.start) return false;
      if (statement.kind === 'param' || statement.kind === 'anchor')
        return true;
      if (statement.kind !== 'declaration' || statement.recurrence)
        return false;
      const symbols = this.analysis.declarations.get(statement.id) ?? [];
      return symbols.every((symbol) => symbol.qualifier !== 'bar');
    });
    const body = node.body.statements;
    const last = body[body.length - 1];
    const result =
      last?.kind === 'expressionStatement'
        ? last.expression
        : ({ id: -1, span: node.span, kind: 'none' } as const);
    return {
      statements: [
        ...prelude,
        ...(last?.kind === 'expressionStatement' ? body.slice(0, -1) : body),
      ],
      result,
      rewindable: node.live,
    };
  }

  private resolveTimeframe(text: Value): Timeframe {
    const found = typeof text === 'string' ? parseTimeframe(text) : undefined;
    if (!found) {
      throw new ScriptRuntimeError(
        'R010',
        `'${typeof text === 'string' ? text : 'this value'}' is not a timeframe. Use forms like 5m, 1H, 4H, 1D, 1W or 1M`,
      );
    }
    const chart = this.runtime.symbol.timeframeSeconds;
    const reachable =
      found.seconds >= chart &&
      (found.months > 0 ? chart <= 604_800 : found.seconds % chart === 0);
    if (!reachable) {
      throw new ScriptRuntimeError(
        'R011',
        `The timeframe ${found.text} cannot be built from ${chart} second bars. An on block needs the chart timeframe or a multiple of it`,
      );
    }
    return found;
  }

  private frameView(found: Timeframe): FrameView {
    this.runtime.request?.(found);
    const key = found.text;
    const existing = this.views.get(key);
    if (existing) return existing;
    const chart = this.runtime.candles;
    const sameAsChart =
      found.months === 0 &&
      found.seconds === this.runtime.symbol.timeframeSeconds;
    const supplied =
      this.runtime.frames[found.seconds] ?? (sameAsChart ? chart : undefined);
    const view = createFrameView(chart, found, supplied);
    this.views.set(key, view);
    return view;
  }

  private conditional(node: IfExpression, unit: Unit): Eval {
    const condition = this.expression(node.condition, unit);
    const consequent = this.block(node.consequent, unit);
    const otherwise = node.otherwise
      ? node.otherwise.kind === 'block'
        ? this.block(node.otherwise, unit)
        : this.conditional(node.otherwise, unit)
      : undefined;
    if (this.everyBar(node)) {
      return (frame) => {
        const taken = condition(frame) === true;
        const first = consequent(frame);
        const second = otherwise?.(frame);
        return taken ? first : otherwise ? second : MISSING;
      };
    }
    return (frame) => {
      if (condition(frame) === true) return consequent(frame);
      return otherwise ? otherwise(frame) : MISSING;
    };
  }

  private everyBar(node: Expression): boolean {
    return isEffectFree(node) && this.keepsMemory(node);
  }

  private blockKeepsMemory(block: Block): boolean {
    return block.statements.some((statement) => {
      switch (statement.kind) {
        case 'declaration':
          return (
            statement.recurrence !== undefined ||
            this.keepsMemory(statement.initializer)
          );
        case 'expressionStatement':
          return this.keepsMemory(statement.expression);
        default:
          return false;
      }
    });
  }

  private keepsMemory(node: Expression): boolean {
    switch (node.kind) {
      case 'unary':
        return this.keepsMemory(node.operand);
      case 'binary':
        return this.keepsMemory(node.left) || this.keepsMemory(node.right);
      case 'call': {
        const info = this.analysis.calls.get(node.id);
        const callee = info?.callee;
        if (callee?.kind === 'builtin' && callee.spec.stateful) return true;
        if (callee?.kind === 'function' && callee.symbol.stateful) return true;
        const args = info
          ? [...info.args, ...info.rest]
          : node.args.map((argument) => argument.value);
        return args.some((argument) => argument && this.keepsMemory(argument));
      }
      case 'member':
        return this.keepsMemory(node.object);
      case 'index':
        return this.keepsMemory(node.object) || this.keepsMemory(node.index);
      case 'history':
        return (
          node.object.kind !== 'identifier' || this.keepsMemory(node.object)
        );
      case 'if':
        return (
          this.keepsMemory(node.condition) ||
          this.blockKeepsMemory(node.consequent) ||
          (node.otherwise
            ? node.otherwise.kind === 'block'
              ? this.blockKeepsMemory(node.otherwise)
              : this.keepsMemory(node.otherwise)
            : false)
        );
      case 'array':
      case 'tuple':
        return node.elements.some((element) => this.keepsMemory(element));
      default:
        return false;
    }
  }

  private block(block: Block, unit: Unit): Eval {
    const steps = block.statements.map((statement) =>
      this.statement(statement, unit),
    );
    return (frame) => {
      let value: Value = MISSING;
      for (const step of steps) {
        value = step(frame);
        if (frame.flow !== NORMAL) break;
      }
      return value;
    };
  }

  private historyRead(node: HistoryExpression, unit: Unit): Eval {
    const offset = node.offset ? this.expression(node.offset, unit) : undefined;
    const fallback: Value = isPrimitive(
      this.analysis.info.get(node.id)?.type ?? { kind: 'any' },
      'bool',
    )
      ? false
      : MISSING;
    const back = (frame: Frame): number =>
      offset ? toNumber(offset(frame)) : 1;
    const target =
      node.object.kind === 'identifier'
        ? this.analysis.resolutions.get(node.object.id)
        : undefined;
    if (target?.kind === 'variable') {
      const symbol = target.symbol;
      return (frame) => {
        const k = back(frame);
        const bar = this.context.bar - k;
        if (Number.isNaN(k) || bar < 0) return fallback;
        if (k === 0)
          return this.globals.slots[this.slotOf(symbol, this.globalUnit)];
        return this.history.get(symbol.id)?.[bar] ?? fallback;
      };
    }
    if (target?.kind === 'value' && target.spec.history) {
      const spec = target.spec;
      return (frame) => {
        const k = back(frame);
        if (Number.isNaN(k) || this.context.bar - k < 0) return fallback;
        return spec.history ? spec.history(this.callContext(), k) : fallback;
      };
    }
    const object = this.expression(node.object, unit);
    const store: Value[] = [];
    return (frame) => {
      const bar = this.context.bar;
      store[bar] = object(frame);
      const k = back(frame);
      if (Number.isNaN(k) || bar - k < 0) return fallback;
      return store[bar - k] ?? fallback;
    };
  }

  private call(node: CallExpression, unit: Unit): Eval {
    const info = this.analysis.calls.get(node.id);
    if (!info) return () => MISSING;
    const args = [...info.args, ...info.rest].map((argument) =>
      argument ? this.expression(argument, unit) : undefined,
    );
    if (info.callee.kind === 'builtin') {
      if (this.inner?.rewindable && info.callee.spec.stateful)
        return this.replayable(info.callee.spec.create, args);
      const impl = info.callee.spec.create();
      return (frame) => {
        const values = args.map((argument) => argument?.(frame));
        return impl(values, this.callContext());
      };
    }
    if (info.callee.kind === 'function')
      return this.userCall(info.callee.symbol, args);
    return () => MISSING;
  }

  private userCall(symbol: FunctionSymbol, args: (Eval | undefined)[]): Eval {
    const unit: Unit = { slots: new Map(), count: 0 };
    const paramSlots = symbol.params.map((param) => this.slotOf(param, unit));
    const defaults = symbol.declaration.params.map((param) =>
      param.defaultValue
        ? this.expression(param.defaultValue, unit)
        : undefined,
    );
    const body = this.block(symbol.declaration.body, unit);
    return (caller) => {
      const frame = newFrame(unit.count);
      paramSlots.forEach((slot, index) => {
        const argument = args[index];
        frame.slots[slot] = argument
          ? argument(caller)
          : defaults[index]?.(frame);
      });
      const value = body(frame);
      return frame.flow === RETURN ? frame.result : value;
    };
  }

  private statement(statement: Statement, unit: Unit): Eval {
    switch (statement.kind) {
      case 'declaration': {
        const run = this.compileDeclaration(statement, unit, false);
        return (frame) => {
          run(frame);
          return undefined;
        };
      }
      case 'assignment':
        return this.assignment(statement, unit);
      case 'expressionStatement':
        return this.expression(statement.expression, unit);
      case 'for':
        return this.forLoop(statement, unit);
      case 'forIn':
        return this.forInLoop(statement, unit);
      case 'while':
        return this.whileLoop(statement, unit);
      case 'break':
        return (frame) => {
          frame.flow = BREAK;
          return undefined;
        };
      case 'continue':
        return (frame) => {
          frame.flow = CONTINUE;
          return undefined;
        };
      case 'return': {
        const value = statement.value
          ? this.expression(statement.value, unit)
          : undefined;
        return (frame) => {
          frame.result = value ? value(frame) : undefined;
          frame.flow = RETURN;
          return undefined;
        };
      }
      default:
        return () => undefined;
    }
  }

  private assignment(statement: Assignment, unit: Unit): Eval {
    const value = this.expression(statement.value, unit);
    const combine = (current: Value, next: Value): Value => {
      if (statement.operator === '=') return next;
      const operation = ARITHMETIC[statement.operator.slice(0, 1)];
      return operation ? operation(toNumber(current), toNumber(next)) : next;
    };
    const target = statement.target;
    if (target.kind === 'identifier') {
      const resolution = this.analysis.resolutions.get(target.id);
      if (resolution?.kind !== 'variable') return () => undefined;
      const slot = this.slotOf(resolution.symbol, unit);
      return (frame) => {
        frame.slots[slot] = combine(frame.slots[slot], value(frame));
        return undefined;
      };
    }
    if (target.kind === 'index') {
      const object = this.expression(target.object, unit);
      const index = this.expression(target.index, unit);
      return (frame) => {
        const list = object(frame);
        const position = toNumber(index(frame));
        if (Array.isArray(list) && Number.isInteger(position)) {
          list[position] = combine(list[position], value(frame));
        }
        return undefined;
      };
    }
    return () => undefined;
  }

  private guard(count: number): void {
    if (count > this.options.maxLoopIterations) {
      throw new ScriptRuntimeError(
        'R001',
        `A loop ran more than ${this.options.maxLoopIterations} times`,
      );
    }
  }

  private afterIteration(frame: Frame): boolean {
    if (frame.flow === BREAK) {
      frame.flow = NORMAL;
      return false;
    }
    if (frame.flow === CONTINUE) {
      frame.flow = NORMAL;
      return true;
    }
    return frame.flow === NORMAL;
  }

  private forLoop(statement: Statement & { kind: 'for' }, unit: Unit): Eval {
    const variable = this.analysis.declarations.get(statement.id)?.[0];
    const slot = variable ? this.slotOf(variable, unit) : 0;
    const from = this.expression(statement.from, unit);
    const to = this.expression(statement.to, unit);
    const step = statement.step
      ? this.expression(statement.step, unit)
      : undefined;
    const body = this.block(statement.body, unit);
    return (frame) => {
      const start = toNumber(from(frame));
      const end = toNumber(to(frame));
      const increment = step ? toNumber(step(frame)) : start <= end ? 1 : -1;
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        Number.isNaN(increment) ||
        increment === 0
      ) {
        return undefined;
      }
      let count = 0;
      for (
        let value = start;
        increment > 0 ? value <= end : value >= end;
        value += increment
      ) {
        this.guard(++count);
        frame.slots[slot] = value;
        body(frame);
        if (!this.afterIteration(frame)) break;
      }
      return undefined;
    };
  }

  private forInLoop(
    statement: Statement & { kind: 'forIn' },
    unit: Unit,
  ): Eval {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const valueSymbol = symbols[symbols.length - 1];
    const indexSymbol = symbols.length > 1 ? symbols[0] : undefined;
    const valueSlot = valueSymbol ? this.slotOf(valueSymbol, unit) : 0;
    const indexSlot = indexSymbol ? this.slotOf(indexSymbol, unit) : undefined;
    const iterable = this.expression(statement.iterable, unit);
    const body = this.block(statement.body, unit);
    return (frame) => {
      const list = iterable(frame);
      if (!Array.isArray(list)) return undefined;
      let count = 0;
      for (let index = 0; index < list.length; index += 1) {
        this.guard(++count);
        frame.slots[valueSlot] = list[index];
        if (indexSlot !== undefined) frame.slots[indexSlot] = index;
        body(frame);
        if (!this.afterIteration(frame)) break;
      }
      return undefined;
    };
  }

  private whileLoop(
    statement: Statement & { kind: 'while' },
    unit: Unit,
  ): Eval {
    const condition = this.expression(statement.condition, unit);
    const body = this.block(statement.body, unit);
    return (frame) => {
      let count = 0;
      while (condition(frame) === true) {
        this.guard(++count);
        body(frame);
        if (!this.afterIteration(frame)) break;
      }
      return undefined;
    };
  }
}

const ARITHMETIC: Readonly<
  Record<string, (a: number, b: number) => number | boolean>
> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
};

export const compileScript = (
  analysis: Analysis,
  runtime: Runtime,
  options: CompileOptions,
): CompiledScript => new Compiler(analysis, runtime, options).compile();
