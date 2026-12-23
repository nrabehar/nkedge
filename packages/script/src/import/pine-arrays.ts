import type { PineArgument, PineExpression } from './pine-syntax';

const ARRAY_TYPES: Readonly<Record<string, string>> = {
  new_float: 'number',
  new_int: 'int',
  new_bool: 'bool',
  new_string: 'text',
  new_color: 'color',
  new_label: 'any',
  new_line: 'any',
  new_box: 'any',
};

const SIMPLE: Readonly<Record<string, string>> = {
  push: 'push',
  pop: 'pop',
  size: 'size',
  clear: 'clear',
  sum: 'total',
  avg: 'mean',
  median: 'median',
  min: 'smallest',
  max: 'largest',
  stdev: 'deviation',
  first: 'first',
  last: 'last',
  indexof: 'indexOf',
  includes: 'has',
  reverse: 'reverse',
  concat: 'concat',
  copy: 'copy',
  remove: 'removeAt',
  insert: 'insert',
  join: 'join',
  slice: 'sublist',
};

export interface ArrayEmitter {
  expression(value: PineExpression): string;
  warn(message: string): void;
}

const MAX_FILLED = 256;

export const arrayType = (property: string): string | undefined =>
  ARRAY_TYPES[property];

export const arrayLiteral = (
  property: string,
  args: PineArgument[],
  emitter: ArrayEmitter,
): string => {
  if (property === 'from') {
    return `[${args.map((item) => emitter.expression(item.value)).join(', ')}]`;
  }
  const size = args.find((item) => item.name === 'size' || !item.name)?.value;
  const initial = args.find((item) => item.name === 'initial_value')?.value;
  const second = args.filter((item) => !item.name)[1]?.value;
  const fill = initial ?? second;
  if (!size || (size.form === 'number' && Number(size.text) === 0)) return '[]';
  if (size.form === 'number' && Number(size.text) <= MAX_FILLED) {
    const value = fill ? emitter.expression(fill) : 'none';
    return `[${Array.from({ length: Number(size.text) }, () => value).join(', ')}]`;
  }
  emitter.warn('Only arrays with a literal size up to 256 can be created');
  return '[]';
};

export const arrayCall = (
  property: string,
  args: PineArgument[],
  emitter: ArrayEmitter,
): string | undefined => {
  const items = args.map((item) => emitter.expression(item.value));
  const [target = '[]', ...rest] = items;
  switch (property) {
    case 'get':
      return `${target}[${rest[0] ?? '0'}]`;
    case 'shift':
      return `removeAt(${target}, 0)`;
    case 'unshift':
      return `insert(${target}, 0, ${rest[0] ?? 'none'})`;
    case 'sort': {
      const order = args[1]?.value;
      const descending =
        order?.form === 'member' && order.property === 'descending';
      return descending ? `sort(${target}, true)` : `sort(${target})`;
    }
    case 'set':
      return `${target}[${rest[0] ?? '0'}] = ${rest[1] ?? 'none'}`;
    default: {
      const mapped = SIMPLE[property];
      return mapped === undefined
        ? undefined
        : `${mapped}(${items.join(', ')})`;
    }
  }
};
