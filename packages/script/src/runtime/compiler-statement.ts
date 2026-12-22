import type { Assignment, Statement } from '../syntax/ast';
import { RecordValue, toNumber, type Value } from './value';
import {
  NORMAL,
  BREAK,
  CONTINUE,
  RETURN,
  ScriptRuntimeError,
  ARITHMETIC,
} from './compiler-support';
import type { Frame, Eval, Unit } from './compiler-support';
import { CallCompiler } from './compiler-call';

export abstract class StatementCompiler extends CallCompiler {
  protected statement(statement: Statement, unit: Unit): Eval {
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

  protected assignment(statement: Assignment, unit: Unit): Eval {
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
    if (target.kind === 'member') {
      const index = this.analysis.fields.get(target.id);
      const object = this.expression(target.object, unit);
      return (frame) => {
        const record = object(frame);
        if (record instanceof RecordValue && index !== undefined) {
          record.fields[index] = combine(record.fields[index], value(frame));
        }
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

  protected guard(count: number): void {
    if (count > this.options.maxLoopIterations) {
      throw new ScriptRuntimeError(
        'R001',
        `A loop ran more than ${this.options.maxLoopIterations} times`,
      );
    }
  }

  protected afterIteration(frame: Frame): boolean {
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

  protected forLoop(statement: Statement & { kind: 'for' }, unit: Unit): Eval {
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

  protected forInLoop(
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

  protected whileLoop(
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
