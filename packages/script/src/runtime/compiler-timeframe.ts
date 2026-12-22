import type {
  Block,
  Expression,
  IfExpression,
  OnExpression,
} from '../syntax/ast';
import { isEffectFree } from '../syntax/purity';
import { confirmedReader, liveReader, type FrameReader } from './frame-eval';
import { createFrameView, type FrameView } from './frames';
import { frameKey, parseTimeframe, type Timeframe } from './timeframe';
import { MISSING, type Candle, type Value } from './value';
import { ScriptRuntimeError } from './compiler-support';
import type {
  Eval,
  Unit,
  CompiledScript,
  InnerProgram,
} from './compiler-support';
import { ExpressionCompiler } from './compiler-expression';

export abstract class TimeframeCompiler extends ExpressionCompiler {
  protected onBlock(node: OnExpression, unit: Unit): Eval {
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
          this.spawn(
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
            program,
          );
        reader = node.live
          ? liveReader(view, create, arity)
          : confirmedReader(view, create, arity);
        chosen = typeof text === 'string' ? text : undefined;
      }
      return reader(this.context.bar);
    };
  }

  protected innerProgram(node: OnExpression): InnerProgram {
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

  protected resolveTimeframe(text: Value): Timeframe {
    const found = typeof text === 'string' ? parseTimeframe(text) : undefined;
    if (!found) {
      throw new ScriptRuntimeError(
        'R010',
        `'${typeof text === 'string' ? text : 'this value'}' is not a timeframe. Use forms like 5m, 1H, 4H, 1D, 1W or 1M`,
      );
    }
    if (!this.runtime.deriveFrames) return found;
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

  protected frameView(found: Timeframe): FrameView {
    this.runtime.request?.(found);
    const key = found.text;
    const existing = this.views.get(key);
    if (existing) return existing;
    const chart = this.runtime.candles;
    const sameAsChart =
      found.months === 0 &&
      found.seconds === this.runtime.symbol.timeframeSeconds;
    const supplied =
      this.runtime.frames[frameKey(found)] ?? (sameAsChart ? chart : undefined);
    if (!supplied && !this.runtime.deriveFrames) {
      throw new ScriptRuntimeError(
        'R012',
        `No ${found.text} data was supplied. A timeframe other than the chart's is read from its own bars, never rebuilt from the chart`,
      );
    }
    const view = createFrameView(chart, found, supplied);
    this.views.set(key, view);
    return view;
  }

  protected conditional(node: IfExpression, unit: Unit): Eval {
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

  protected everyBar(node: Expression): boolean {
    return isEffectFree(node) && this.keepsMemory(node);
  }

  protected blockKeepsMemory(block: Block): boolean {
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

  protected keepsMemory(node: Expression): boolean {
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
}
