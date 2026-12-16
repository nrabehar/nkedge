import { PALETTE } from '../stdlib/color';
import { parseTimeframe } from '../runtime/timeframe';
import {
  ADDITIVE,
  AND,
  COMPARISON,
  EQUALITY,
  hex,
  MULTIPLICATIVE,
  OR,
  type Emitted,
} from './emit';

export interface Scope {
  lines: string[];
  pending: string[];
  indent: number;
}

export const BINARY_TEXT: Readonly<Record<string, [string, number]>> = {
  '||': ['or', OR],
  '&&': ['and', AND],
  '==': ['==', EQUALITY],
  '!=': ['!=', EQUALITY],
  '<': ['<', COMPARISON],
  '<=': ['<=', COMPARISON],
  '>': ['>', COMPARISON],
  '>=': ['>=', COMPARISON],
  '+': ['+', ADDITIVE],
  '-': ['-', ADDITIVE],
  '*': ['*', MULTIPLICATIVE],
  '/': ['/', MULTIPLICATIVE],
  '%': ['%', MULTIPLICATIVE],
};

const COLOR_NAMES: ReadonlyMap<number, string> = new Map(
  Object.entries(PALETTE).map(([name, value]) => [value, name]),
);

export const colorLiteral = (rgba: number): string => {
  const known = COLOR_NAMES.get(rgba);
  if (known) return `color.${known}`;
  const red = (rgba >>> 24) & 255;
  const green = (rgba >>> 16) & 255;
  const blue = (rgba >>> 8) & 255;
  const alpha = rgba & 255;
  return `#${hex(red)}${hex(green)}${hex(blue)}${alpha === 255 ? '' : hex(alpha)}`.toUpperCase();
};

export const numberLiteral = (value: number, isInt: boolean): string => {
  if (isInt || !Number.isInteger(value)) return String(value);
  return value.toFixed(1);
};

export const DRAW_LIMITS: readonly (readonly [string, string])[] = [
  ['line', 'max_lines_count'],
  ['box', 'max_boxes_count'],
  ['note', 'max_labels_count'],
];

export const number = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : String(value);

export const numberText = (value: number): string =>
  Number.isInteger(value) ? value.toFixed(1) : String(value);

export const pineFrame = (text: string): string => {
  const found = parseTimeframe(text);
  if (!found) return text;
  const count = Number(text.slice(0, -1));
  const unit = text.slice(-1);
  if (found.months > 0) return `${count}M`;
  if (unit === 's') return `${count}S`;
  if (unit === 'm') return `${count}`;
  if (unit === 'H' || unit === 'h') return `${count * 60}`;
  if (unit === 'D' || unit === 'd') return `${count}D`;
  return `${count}W`;
};

export const TIMEFRAME_FUNCTION = [
  'nk_timeframe(string value) =>',
  '    int size = str.length(value)',
  '    string unit = str.substring(value, size - 1)',
  '    string count = str.substring(value, 0, size - 1)',
  '    unit == "s" ? count + "S" : unit == "m" ? count : unit == "H" or unit == "h" ? str.tostring(int(str.tonumber(count)) * 60) : unit == "D" or unit == "d" ? count + "D" : unit == "W" or unit == "w" ? count + "W" : count + "M"',
  '',
];

export const wrapArg = (item: Emitted | undefined): string =>
  item?.text ?? 'na';

export const tail = (options: readonly string[]): string =>
  options.length > 0 ? `, ${options.join(', ')}` : '';
