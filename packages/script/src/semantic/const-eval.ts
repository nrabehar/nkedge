import type { Runtime } from '../runtime/context';
import {
  DEFAULT_SYMBOL,
  MISSING,
  toNumber,
  type Value,
} from '../runtime/value';
import { formatValue } from '../stdlib/text';
import type { CallExpression, Expression } from '../syntax/ast';
import type { CallInfo, Resolution } from './symbols';

const CONSTANT_RUNTIME: Runtime = {
  candles: [],
  symbol: DEFAULT_SYMBOL,
  params: {},
  lastBarConfirmed: true,
  anchors: {},
  frames: {},
  feeds: {},
  wantFeed: () => undefined,
};

const context = { bar: 0, runtime: CONSTANT_RUNTIME };

export interface ConstEnvironment {
  resolve(node: Expression): Resolution | undefined;
  call(node: CallExpression): CallInfo | undefined;
}

export interface Constant {
  value: Value;
}

const binary = (operator: string, left: Value, right: Value): Value => {
  if (operator === '??') {
    return typeof left === 'number' && Number.isNaN(left)
      ? right
      : (left ?? right);
  }
  if (
    operator === '+' &&
    (typeof left === 'string' || typeof right === 'string')
  ) {
    return formatValue(left) + formatValue(right);
  }
  const a = toNumber(left);
  const b = toNumber(right);
  switch (operator) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      return a / b;
    case '%':
      return a % b;
    case '==':
      return left === right;
    case '!=':
      return left !== right;
    case '<':
      return a < b;
    case '<=':
      return a <= b;
    case '>':
      return a > b;
    case '>=':
      return a >= b;
    case '&&':
      return left === true && right === true;
    case '||':
      return left === true || right === true;
    default:
      return undefined;
  }
};

const evaluateCall = (
  node: CallExpression,
  environment: ConstEnvironment,
): Constant | undefined => {
  const info = environment.call(node);
  if (info?.callee.kind !== 'builtin' || info.callee.spec.stateful)
    return undefined;
  const values: Value[] = [];
  for (const argument of [...info.args, ...info.rest]) {
    if (argument === undefined) {
      values.push(undefined);
      continue;
    }
    const evaluated = evaluateConst(argument, environment);
    if (!evaluated) return undefined;
    values.push(evaluated.value);
  }
  return { value: info.callee.spec.create()(values, context) };
};

export const evaluateConst = (
  node: Expression,
  environment: ConstEnvironment,
): Constant | undefined => {
  switch (node.kind) {
    case 'number':
    case 'string':
    case 'bool':
      return { value: node.value };
    case 'color':
      return { value: node.rgba };
    case 'none':
      return { value: MISSING };
    case 'unary': {
      const operand = evaluateConst(node.operand, environment);
      if (!operand) return undefined;
      if (node.operator === '!') return { value: operand.value !== true };
      const number = toNumber(operand.value);
      return { value: node.operator === '-' ? -number : number };
    }
    case 'binary': {
      const left = evaluateConst(node.left, environment);
      const right = evaluateConst(node.right, environment);
      return left && right
        ? { value: binary(node.operator, left.value, right.value) }
        : undefined;
    }
    case 'array': {
      const elements: Value[] = [];
      for (const element of node.elements) {
        const evaluated = evaluateConst(element, environment);
        if (!evaluated) return undefined;
        elements.push(evaluated.value);
      }
      return { value: elements };
    }
    case 'identifier':
    case 'member': {
      const resolution = environment.resolve(node);
      return resolution?.kind === 'value' &&
        resolution.spec.qualifier === 'const'
        ? { value: resolution.spec.read(context) }
        : undefined;
    }
    case 'call':
      return evaluateCall(node, environment);
    default:
      return undefined;
  }
};
