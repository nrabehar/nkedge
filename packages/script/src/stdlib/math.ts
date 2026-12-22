import { isMissing, MISSING, toNumber, type Value } from '../runtime/value';
import {
  ANY,
  BOOL,
  INT,
  NUMBER,
  isPrimitive,
  type Type,
} from '../semantic/types';
import {
  optional,
  pure,
  required,
  type FunctionSpec,
  type ValueSpec,
} from './spec';

type ReturnSpec = Type | ((args: readonly Type[]) => Type);

const numericResult = (args: readonly Type[]): Type =>
  args.every((arg) => isPrimitive(arg, 'int')) ? INT : NUMBER;

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: ReturnSpec,
  impl: (
    args: readonly Value[],
    context: Parameters<ReturnType<FunctionSpec['create']>>[1],
  ) => Value,
  rest?: FunctionSpec['rest'],
): FunctionSpec => {
  const spec: FunctionSpec = {
    name,
    category: 'math',
    summary,
    params,
    returns,
    result: 'args',
    stateful: false,
    create: pure(impl),
  };
  if (rest) spec.rest = rest;
  return spec;
};

const unary = (
  name: string,
  summary: string,
  operation: (value: number) => number,
  returns: ReturnSpec = NUMBER,
): FunctionSpec =>
  define(name, summary, [required('value', NUMBER)], returns, (args) =>
    operation(toNumber(args[0])),
  );

const variadic = (
  name: string,
  summary: string,
  reduce: (values: number[]) => number,
): FunctionSpec =>
  define(
    name,
    summary,
    [required('first', NUMBER), required('second', NUMBER)],
    numericResult,
    (args) => {
      const values = args.map(toNumber);
      return values.some(Number.isNaN) ? MISSING : reduce(values);
    },
    required('more', NUMBER),
  );

const roundTo = (value: number, digits: number): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export const mathFunctions: FunctionSpec[] = [
  unary('abs', 'Absolute value', Math.abs, numericResult),
  unary('ceil', 'Smallest integer not below the value', Math.ceil, INT),
  unary('floor', 'Largest integer not above the value', Math.floor, INT),
  unary('sqrt', 'Square root', Math.sqrt),
  unary('log', 'Natural logarithm', Math.log),
  unary('log10', 'Base-10 logarithm', Math.log10),
  unary('exp', 'Exponential', Math.exp),
  unary('sin', 'Sine', Math.sin),
  unary('cos', 'Cosine', Math.cos),
  unary('tan', 'Tangent', Math.tan),
  unary('asin', 'Arc sine', Math.asin),
  unary('acos', 'Arc cosine', Math.acos),
  unary('atan', 'Arc tangent', Math.atan),
  unary(
    'trunc',
    'Integer part of the value, dropping the decimals',
    Math.trunc,
    INT,
  ),
  unary('cbrt', 'Cube root', Math.cbrt),
  unary('log2', 'Base-2 logarithm', Math.log2),
  unary(
    'degrees',
    'Convert radians to degrees',
    (value) => (value * 180) / Math.PI,
  ),
  unary(
    'radians',
    'Convert degrees to radians',
    (value) => (value * Math.PI) / 180,
  ),
  define(
    'atan2',
    'Angle of the point (x, y) in radians',
    [required('y', NUMBER), required('x', NUMBER)],
    NUMBER,
    (args) => Math.atan2(toNumber(args[0]), toNumber(args[1])),
  ),
  define(
    'hypot',
    'Length of the hypotenuse of a right triangle with two sides',
    [required('first', NUMBER), required('second', NUMBER)],
    NUMBER,
    (args) => Math.hypot(toNumber(args[0]), toNumber(args[1])),
  ),
  define(
    'lerp',
    'The value a fraction of the way from one number to another',
    [
      required('from', NUMBER),
      required('to', NUMBER),
      required('fraction', NUMBER),
    ],
    NUMBER,
    (args) =>
      toNumber(args[0]) +
      (toNumber(args[1]) - toNumber(args[0])) * toNumber(args[2]),
  ),
  {
    name: 'random',
    category: 'math',
    summary:
      'A repeatable pseudo-random number from 0 up to 1; the same seed always gives the same sequence',
    params: [optional('seed', INT, 'param')],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: () => {
      let state: number | undefined;
      return (args) => {
        state ??= (isMissing(args[0]) ? 1 : toNumber(args[0])) >>> 0;
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), state | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
      };
    },
  },
  unary('sign', 'Sign: -1, 0 or 1', (value) => Math.sign(value), INT),
  define(
    'round',
    'Round to the nearest integer, or to some decimal digits',
    [required('value', NUMBER), optional('digits', INT, 'param')],
    (args) => (args.length > 1 ? NUMBER : INT),
    (args) =>
      isMissing(args[1])
        ? Math.round(toNumber(args[0]))
        : roundTo(toNumber(args[0]), toNumber(args[1])),
  ),
  define(
    'pow',
    'Raise a value to a power',
    [required('base', NUMBER), required('exponent', NUMBER)],
    NUMBER,
    (args) => toNumber(args[0]) ** toNumber(args[1]),
  ),
  define(
    'clamp',
    'Limit a value between a lower and an upper bound',
    [
      required('value', NUMBER),
      required('low', NUMBER),
      required('high', NUMBER),
    ],
    NUMBER,
    (args) =>
      Math.min(
        Math.max(toNumber(args[0]), toNumber(args[1])),
        toNumber(args[2]),
      ),
  ),
  define(
    'roundTick',
    'Round a price to the smallest price increment of the symbol',
    [required('price', NUMBER)],
    NUMBER,
    (args, context) => {
      const tick = context.runtime.symbol.mintick;
      return Math.round(toNumber(args[0]) / tick) * tick;
    },
  ),
  variadic('max', 'Largest of the values', (values) => Math.max(...values)),
  variadic('min', 'Smallest of the values', (values) => Math.min(...values)),
  variadic(
    'avg',
    'Average of the values',
    (values) => values.reduce((sum, value) => sum + value, 0) / values.length,
  ),
  define(
    'missing',
    'True when a value is none',
    [required('value', ANY)],
    BOOL,
    (args) => isMissing(args[0]),
  ),
  define(
    'toInt',
    'Truncate toward zero',
    [required('value', NUMBER)],
    INT,
    (args) => Math.trunc(toNumber(args[0])),
  ),
  {
    name: 'sum',
    category: 'math',
    summary: 'Rolling sum over the last bars',
    params: [required('source', NUMBER), required('length', INT, 'param')],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: () => {
      const window: number[] = [];
      return (args) => {
        const length = toNumber(args[1]);
        window.push(toNumber(args[0]));
        if (window.length > length) window.shift();
        if (window.length < length) return MISSING;
        let total = 0;
        for (const value of window) total += value;
        return total;
      };
    },
  },
  {
    name: 'carry',
    category: 'math',
    summary: 'Last value that was not none',
    params: [required('source', NUMBER)],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: () => {
      let last = MISSING;
      return (args) => {
        const value = toNumber(args[0]);
        if (!Number.isNaN(value)) last = value;
        return last;
      };
    },
  },
];

const constant = (name: string, summary: string, value: number): ValueSpec => ({
  name,
  category: 'math',
  summary,
  type: NUMBER,
  qualifier: 'const',
  read: () => value,
});

export const mathValues: ValueSpec[] = [
  constant('pi', 'The constant π', Math.PI),
  constant('e', "Euler's number", Math.E),
];
