import type { FunctionSymbol } from '../semantic/symbols';
import { isPrimitive } from '../semantic/types';
import type { Block, CallExpression, HistoryExpression } from '../syntax/ast';
import { MISSING, RecordValue, toNumber, type Value } from './value';
import { NORMAL, RETURN, newFrame } from './compiler-support';
import type { Frame, Eval, Unit } from './compiler-support';
import { TimeframeCompiler } from './compiler-timeframe';

export abstract class CallCompiler extends TimeframeCompiler {
  protected block(block: Block, unit: Unit): Eval {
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

  protected historyRead(node: HistoryExpression, unit: Unit): Eval {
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

  protected call(node: CallExpression, unit: Unit): Eval {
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
    if (info.callee.kind === 'record') {
      const symbol = info.callee.symbol;
      const defaults = symbol.fields.map((field) =>
        field.defaultValue
          ? this.expression(field.defaultValue, unit)
          : undefined,
      );
      return (frame) =>
        new RecordValue(
          symbol.name,
          symbol.fields.map((_, index) =>
            args[index] ? args[index](frame) : defaults[index]?.(frame),
          ),
        );
    }
    if (info.callee.kind === 'function')
      return this.userCall(info.callee.symbol, args);
    return () => MISSING;
  }

  protected userCall(symbol: FunctionSymbol, args: (Eval | undefined)[]): Eval {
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
}
