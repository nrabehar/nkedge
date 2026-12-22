import { MISSING, toNumber, type Value } from '../runtime/value';
import {
  ANY,
  BOOL,
  INT,
  NUMBER,
  VOID,
  listOf,
  type Type,
} from '../semantic/types';
import { formatValue } from './text';
import { optional, pure, required, type FunctionSpec } from './spec';

const LIST = listOf(ANY);

const elementOf = (types: readonly Type[]): Type => {
  const first = types[0];
  return first?.kind === 'list' ? first.element : ANY;
};

const listOfValues = (value: Value): Value[] | undefined =>
  Array.isArray(value) ? value : undefined;

const numbersOf = (list: readonly Value[]): number[] =>
  list.flatMap((item) =>
    typeof item === 'number' && !Number.isNaN(item) ? [item] : [],
  );

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: FunctionSpec['returns'],
  impl: (list: Value[], args: readonly Value[]) => Value,
): FunctionSpec => ({
  name,
  category: 'lists',
  summary,
  params,
  returns,
  result: 'bar',
  stateful: false,
  create: pure((args) => {
    const list = listOfValues(args[0]);
    return list ? impl(list, args) : MISSING;
  }),
});

export const listFunctions: FunctionSpec[] = [
  define(
    'push',
    'Add a value at the end of a list',
    [required('list', LIST), required('value', ANY)],
    VOID,
    (list, args) => {
      list.push(args[1]);
      return undefined;
    },
  ),
  define(
    'insert',
    'Add a value at a position of a list',
    [required('list', LIST), required('position', INT), required('value', ANY)],
    VOID,
    (list, args) => {
      const position = toNumber(args[1]);
      if (
        Number.isInteger(position) &&
        position >= 0 &&
        position <= list.length
      )
        list.splice(position, 0, args[2]);
      return undefined;
    },
  ),
  define(
    'pop',
    'Remove and give back the last value of a list',
    [required('list', LIST)],
    elementOf,
    (list) => list.pop() ?? MISSING,
  ),
  define(
    'removeAt',
    'Remove and give back the value at a position of a list',
    [required('list', LIST), required('position', INT)],
    elementOf,
    (list, args) => {
      const position = toNumber(args[1]);
      return Number.isInteger(position)
        ? (list.splice(position, 1)[0] ?? MISSING)
        : MISSING;
    },
  ),
  define(
    'first',
    'First value of a list, or none',
    [required('list', LIST)],
    elementOf,
    (list) => list[0] ?? MISSING,
  ),
  define(
    'last',
    'Last value of a list, or none',
    [required('list', LIST)],
    elementOf,
    (list) => list[list.length - 1] ?? MISSING,
  ),
  define(
    'indexOf',
    'Position of a value in a list, or none',
    [
      required('list', LIST),
      required('value', ANY),
      optional('from', INT, 'param'),
    ],
    INT,
    (list, args) => {
      const found = list.indexOf(args[1], toNumber(args[2]) || 0);
      return found < 0 ? MISSING : found;
    },
  ),
];

const numberList = (
  name: string,
  summary: string,
  impl: (values: number[]) => number,
): FunctionSpec =>
  define(name, summary, [required('list', listOf(NUMBER))], NUMBER, (list) => {
    const values = numbersOf(list);
    return values.length === 0 ? MISSING : impl(values);
  });

const middle = (values: number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  const low = sorted[half] ?? MISSING;
  const before = sorted[half - 1] ?? low;
  return sorted.length % 2 === 0 ? (before + low) / 2 : low;
};

const comparable = (a: Value, b: Value): number => {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return formatValue(a).localeCompare(formatValue(b));
};

export const listToolkit: FunctionSpec[] = [
  define(
    'sort',
    'Sort a list in place, smallest first unless descending is true',
    [required('list', LIST), optional('descending', BOOL, 'param')],
    VOID,
    (list, args) => {
      list.sort((a, b) => comparable(a, b));
      if (args[1] === true) list.reverse();
      return undefined;
    },
  ),
  define(
    'reverse',
    'Reverse a list in place',
    [required('list', LIST)],
    VOID,
    (list) => {
      list.reverse();
      return undefined;
    },
  ),
  define(
    'sublist',
    'A new list holding the values from a position up to, not including, another',
    [required('list', LIST), required('from', INT), optional('to', INT)],
    (types) => types[0] ?? LIST,
    (list, args) => {
      const from = toNumber(args[1]);
      const to = toNumber(args[2]);
      return list.slice(
        Number.isNaN(from) ? 0 : from,
        Number.isNaN(to) ? undefined : to,
      );
    },
  ),
  define(
    'concat',
    'A new list holding the values of two lists',
    [required('list', LIST), required('other', LIST)],
    (types) => types[0] ?? LIST,
    (list, args) => [...list, ...(Array.isArray(args[1]) ? args[1] : [])],
  ),
  define(
    'copy',
    'A new list with the same values',
    [required('list', LIST)],
    (types) => types[0] ?? LIST,
    (list) => [...list],
  ),
  numberList('total', 'Sum of the numbers of a list', (values) =>
    values.reduce((sum, value) => sum + value, 0),
  ),
  numberList(
    'mean',
    'Average of the numbers of a list',
    (values) => values.reduce((sum, value) => sum + value, 0) / values.length,
  ),
  numberList('median', 'Middle value of the numbers of a list', middle),
  numberList('smallest', 'Smallest number of a list', (values) =>
    Math.min(...values),
  ),
  numberList('largest', 'Largest number of a list', (values) =>
    Math.max(...values),
  ),
  numberList(
    'deviation',
    'Standard deviation of the numbers of a list',
    (values) => {
      const average =
        values.reduce((sum, value) => sum + value, 0) / values.length;
      return Math.sqrt(
        values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
          values.length,
      );
    },
  ),
];
