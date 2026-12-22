import {
  isMissing,
  MapValue,
  MISSING,
  RecordValue,
  toNumber,
  type Value,
} from '../runtime/value';
import { ANY, BOOL, INT, NUMBER, TEXT } from '../semantic/types';
import { optional, pure, required, type FunctionSpec } from './spec';

export const formatValue = (value: Value, pattern?: string): string => {
  if (isMissing(value)) return 'none';
  if (value instanceof RecordValue) return value.name;
  if (value instanceof MapValue) return `map(${String(value.entries.size)})`;
  if (Array.isArray(value))
    return value.map((item) => formatValue(item)).join(',');
  if (typeof value !== 'number') return String(value);
  if (pattern === undefined || pattern === '') return String(value);
  const decimals = /\.(#+|0+)$/.exec(pattern)?.[1]?.length;
  if (decimals !== undefined) return value.toFixed(decimals);
  return String(Math.round(value));
};

const text = (value: Value): string => (typeof value === 'string' ? value : '');

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: FunctionSpec['returns'],
  impl: (args: readonly Value[]) => Value,
): FunctionSpec => ({
  name,
  category: 'text',
  summary,
  params,
  returns,
  result: 'args',
  stateful: false,
  create: pure(impl),
});

export const textFunctions: FunctionSpec[] = [
  define(
    'fmt',
    'Turn a value into text, with an optional pattern such as 0.00',
    [required('value', ANY), optional('pattern', TEXT, 'param')],
    TEXT,
    (args) =>
      formatValue(args[0], typeof args[1] === 'string' ? args[1] : undefined),
  ),
  {
    name: 'fmtPrice',
    category: 'text',
    summary: 'Turn a price into text with the decimals of the symbol',
    params: [required('value', NUMBER)],
    returns: TEXT,
    result: 'args',
    stateful: false,
    create: pure((args, context) => {
      const tick = context.runtime.symbol.mintick;
      const decimals = Math.min(
        10,
        Math.max(0, Math.ceil(-Math.log10(tick) - 1e-9)),
      );
      const value = args[0];
      return typeof value === 'number' && !Number.isNaN(value)
        ? value.toFixed(decimals)
        : 'none';
    }),
  },
  define(
    'parseNumber',
    'Read a number from text, or none',
    [required('value', TEXT)],
    NUMBER,
    (args) => {
      const trimmed = text(args[0]).trim();
      const parsed = Number(trimmed);
      return trimmed === '' || Number.isNaN(parsed) ? MISSING : parsed;
    },
  ),
  define(
    'len',
    'Number of characters',
    [required('value', TEXT)],
    INT,
    (args) => text(args[0]).length,
  ),
  define('upper', 'Upper case', [required('value', TEXT)], TEXT, (args) =>
    text(args[0]).toUpperCase(),
  ),
  define('lower', 'Lower case', [required('value', TEXT)], TEXT, (args) =>
    text(args[0]).toLowerCase(),
  ),
  define(
    'trim',
    'Remove surrounding spaces',
    [required('value', TEXT)],
    TEXT,
    (args) => text(args[0]).trim(),
  ),
  define(
    'contains',
    'True when the text contains a fragment',
    [required('value', TEXT), required('fragment', TEXT)],
    BOOL,
    (args) => text(args[0]).includes(text(args[1])),
  ),
  define(
    'startsWith',
    'True when the text starts with a fragment',
    [required('value', TEXT), required('fragment', TEXT)],
    BOOL,
    (args) => text(args[0]).startsWith(text(args[1])),
  ),
  define(
    'endsWith',
    'True when the text ends with a fragment',
    [required('value', TEXT), required('fragment', TEXT)],
    BOOL,
    (args) => text(args[0]).endsWith(text(args[1])),
  ),
  define(
    'replace',
    'Replace every occurrence of a fragment',
    [
      required('value', TEXT),
      required('fragment', TEXT),
      required('with', TEXT),
    ],
    TEXT,
    (args) => text(args[0]).replaceAll(text(args[1]), text(args[2])),
  ),
  define(
    'slice',
    'Part of a text between two positions',
    [required('value', TEXT), required('from', INT), optional('to', INT)],
    TEXT,
    (args) =>
      text(args[0]).slice(
        toNumber(args[1]),
        isMissing(args[2]) ? undefined : toNumber(args[2]),
      ),
  ),
];
