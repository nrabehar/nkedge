import { MISSING, toNumber, type Value } from '../runtime/value';
import { ANY, BOOL, INT, VOID, listOf, type Type } from '../semantic/types';
import { optional, pure, required, type FunctionSpec } from './spec';

const LIST = listOf(ANY);

const elementOf = (types: readonly Type[]): Type => {
  const first = types[0];
  return first?.kind === 'list' ? first.element : ANY;
};

const listOfValues = (value: Value): Value[] | undefined =>
  Array.isArray(value) ? value : undefined;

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
  define('clear', 'Empty a list', [required('list', LIST)], VOID, (list) => {
    list.length = 0;
    return undefined;
  }),
  define(
    'size',
    'Number of values in a list',
    [required('list', LIST)],
    INT,
    (list) => list.length,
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
    'has',
    'True when a list holds a value',
    [required('list', LIST), required('value', ANY)],
    BOOL,
    (list, args) => list.includes(args[1]),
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
