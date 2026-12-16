import type { Analysis, VariableSymbol } from '../semantic/symbols';
import type {
  Block,
  CallExpression,
  Expression,
  HistoryExpression,
  IfExpression,
  OnExpression,
  Statement,
} from '../syntax/ast';
import type { CallContext, Impl, Runtime } from './context';
import { type FrameView } from './frames';
import { createOutputs, type OutputRuntime } from './output-runtime';
import { type Value } from './value';
import { newFrame } from './compiler-support';
import type {
  Frame,
  Eval,
  Unit,
  InnerProgram,
  Site,
  CompileOptions,
  CompiledScript,
} from './compiler-support';

export abstract class CompilerBase {
  protected readonly globalUnit: Unit = { slots: new Map(), count: 0 };

  protected readonly globals: Frame;

  protected readonly history = new Map<number, Value[]>();

  protected readonly historySymbols: {
    symbol: VariableSymbol;
    slot: number;
  }[] = [];
  protected readonly context: { bar: number; runtime: Runtime };
  protected readonly outputs: OutputRuntime;

  protected readonly analysis: Analysis;
  protected readonly runtime: Runtime;
  protected readonly options: CompileOptions;
  protected readonly inner: InnerProgram | undefined;
  protected readonly views = new Map<string, FrameView>();
  protected readonly sites: Site[] = [];
  protected result: Value;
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

  protected rewind(bar: number): void {
    for (const site of this.sites) {
      if (site.last < bar) continue;
      site.stale = true;
      if (site.log.length > bar) site.log.length = bar;
    }
  }

  protected rebuild(site: Site, bar: number): void {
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

  protected replayable(create: () => Impl, args: (Eval | undefined)[]): Eval {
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

  protected recordHistory(id: number, bar: number, value: Value): void {
    let series = this.history.get(id);
    if (!series) {
      series = [];
      this.history.set(id, series);
    }
    series[bar] = value;
  }

  protected slotOf(symbol: VariableSymbol, unit: Unit): number {
    const existing = unit.slots.get(symbol.id);
    if (existing !== undefined) return existing;
    const slot = unit.count++;
    unit.slots.set(symbol.id, slot);
    return slot;
  }

  protected trackHistory(symbol: VariableSymbol, slot: number): void {
    if (symbol.history) this.historySymbols.push({ symbol, slot });
  }

  protected callContext(): CallContext {
    return this.context;
  }

  protected abstract compileDeclaration(
    statement: Statement & { kind: 'declaration' },
    unit: Unit,
    topLevel: boolean,
  ): (frame: Frame) => void;

  protected abstract onBlock(node: OnExpression, unit: Unit): Eval;

  protected abstract conditional(node: IfExpression, unit: Unit): Eval;

  protected abstract everyBar(node: Expression): boolean;

  protected abstract block(block: Block, unit: Unit): Eval;

  protected abstract historyRead(node: HistoryExpression, unit: Unit): Eval;

  protected abstract call(node: CallExpression, unit: Unit): Eval;

  protected abstract statement(statement: Statement, unit: Unit): Eval;

  protected abstract spawn(
    runtime: Runtime,
    program: InnerProgram,
  ): CompiledScript;
}
