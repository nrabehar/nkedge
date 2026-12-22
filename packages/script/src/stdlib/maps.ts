import { MapValue, MISSING, type Value } from '../runtime/value';
import {
  ANY,
  BOOL,
  INT,
  VOID,
  listOf,
  mapOf,
  type Type,
} from '../semantic/types';
import { pure, required, type FunctionSpec } from './spec';

const MAP = mapOf(ANY, ANY);

type Key = string | number | boolean;

const keyOf = (value: Value): Key | undefined =>
  typeof value === 'string' ||
  typeof value === 'boolean' ||
  (typeof value === 'number' && !Number.isNaN(value))
    ? value
    : undefined;

const valueTypeOf = (types: readonly Type[]): Type => {
  const first = types[0];
  return first?.kind === 'map' ? first.value : ANY;
};

const keyTypeOf = (types: readonly Type[]): Type => {
  const first = types[0];
  return first?.kind === 'map' ? listOf(first.key) : listOf(ANY);
};

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: FunctionSpec['returns'],
  impl: (map: MapValue, args: readonly Value[]) => Value,
): FunctionSpec => ({
  name,
  category: 'maps',
  summary,
  params,
  returns,
  result: 'bar',
  stateful: false,
  create: pure((args) =>
    args[0] instanceof MapValue ? impl(args[0], args) : MISSING,
  ),
});

export const mapFunctions: FunctionSpec[] = [
  {
    name: 'map',
    category: 'maps',
    summary: 'A new empty map from keys to values',
    params: [],
    returns: MAP,
    result: 'bar',
    stateful: false,
    create: pure(() => new MapValue()),
  },
  define(
    'put',
    'Set the value kept under a key of a map',
    [required('map', MAP), required('key', ANY), required('value', ANY)],
    VOID,
    (map, args) => {
      const key = keyOf(args[1]);
      if (key !== undefined) map.entries.set(key, args[2]);
      return undefined;
    },
  ),
  define(
    'get',
    'The value kept under a key of a map, or none',
    [required('map', MAP), required('key', ANY)],
    valueTypeOf,
    (map, args) => {
      const key = keyOf(args[1]);
      return key === undefined ? MISSING : (map.entries.get(key) ?? MISSING);
    },
  ),
  define(
    'hasKey',
    'True when a map holds a key',
    [required('map', MAP), required('key', ANY)],
    BOOL,
    (map, args) => {
      const key = keyOf(args[1]);
      return key !== undefined && map.entries.has(key);
    },
  ),
  define(
    'removeKey',
    'Remove a key of a map and give back its value',
    [required('map', MAP), required('key', ANY)],
    valueTypeOf,
    (map, args) => {
      const key = keyOf(args[1]);
      if (key === undefined) return MISSING;
      const value = map.entries.get(key) ?? MISSING;
      map.entries.delete(key);
      return value;
    },
  ),
  define(
    'keys',
    'The keys of a map, in the order they were added',
    [required('map', MAP)],
    keyTypeOf,
    (map) => [...map.entries.keys()],
  ),
  define(
    'values',
    'The values of a map, in the order their keys were added',
    [required('map', MAP)],
    (types) => listOf(valueTypeOf(types)),
    (map) => [...map.entries.values()],
  ),
];

const CONTAINER = ANY;

const container = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: FunctionSpec['returns'],
  impl: (target: Value, args: readonly Value[]) => Value,
): FunctionSpec => ({
  name,
  category: 'lists',
  summary,
  params,
  returns,
  result: 'bar',
  stateful: false,
  create: pure((args) => impl(args[0], args)),
});

export const containerFunctions: FunctionSpec[] = [
  container(
    'size',
    'Number of values in a list or of keys in a map',
    [required('collection', CONTAINER)],
    INT,
    (target) =>
      Array.isArray(target)
        ? target.length
        : target instanceof MapValue
          ? target.entries.size
          : MISSING,
  ),
  container(
    'clear',
    'Empty a list or a map',
    [required('collection', CONTAINER)],
    VOID,
    (target) => {
      if (Array.isArray(target)) target.length = 0;
      else if (target instanceof MapValue) target.entries.clear();
      return undefined;
    },
  ),
  container(
    'has',
    'True when a list holds a value or a map holds a key',
    [required('collection', CONTAINER), required('value', ANY)],
    BOOL,
    (target, args) => {
      if (Array.isArray(target)) return target.includes(args[1]);
      const key = keyOf(args[1]);
      return (
        target instanceof MapValue &&
        key !== undefined &&
        target.entries.has(key)
      );
    },
  ),
];
