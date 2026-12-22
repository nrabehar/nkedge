import type { Expression } from '../syntax/ast';
import { isMissing, MISSING, RecordValue, toNumber } from './value';
import { textOf, ARITHMETIC } from './compiler-support';
import type { Eval, Unit } from './compiler-support';
import { CompilerBase } from './compiler-base';

export abstract class ExpressionCompiler extends CompilerBase {
  protected expression(node: Expression, unit: Unit): Eval {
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
      case 'member': {
        const member = this.analysis.enums.get(node.id);
        if (member !== undefined) return () => member;
        const index = this.analysis.fields.get(node.id);
        if (index === undefined) return this.reference(node, unit);
        const object = this.expression(node.object, unit);
        return (frame) => {
          const record = object(frame);
          return record instanceof RecordValue
            ? (record.fields[index] ?? MISSING)
            : MISSING;
        };
      }
      case 'identifier':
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

  protected reference(node: Expression, unit: Unit): Eval {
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

  protected unary(operator: string, operand: Eval): Eval {
    if (operator === '!') return (frame) => operand(frame) !== true;
    if (operator === '-') return (frame) => -toNumber(operand(frame));
    return (frame) => toNumber(operand(frame));
  }

  protected binary(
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

  protected arithmetic(operator: string, left: Eval, right: Eval): Eval {
    const operation = ARITHMETIC[operator];
    if (!operation) return () => MISSING;
    return (frame) => operation(toNumber(left(frame)), toNumber(right(frame)));
  }
}
