import type {
  AssignmentOperator,
  BinaryOperator,
  DrawShape,
  OutputKind,
  ScriptKind,
} from './ast';
import type { Span } from './source';

export const SCRIPT_KINDS: readonly ScriptKind[] = [
  'indicator',
  'strategy',
  'library',
  'tool',
];
export const OUTPUT_KINDS: readonly OutputKind[] = [
  'show',
  'level',
  'fill',
  'shade',
  'candle',
  'paintbar',
  'mark',
  'alert',
  'trace',
  'draw',
  'enter',
  'exit',
  'cancel',
];
export const DRAW_SHAPES: readonly DrawShape[] = [
  'line',
  'box',
  'ellipse',
  'note',
  'path',
  'cell',
];
export const ASSIGNMENT_OPERATORS: readonly AssignmentOperator[] = [
  '=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
];

export const PIPE_PRECEDENCE = 1;
export const BINARY_PRECEDENCE: Readonly<Record<BinaryOperator, number>> = {
  '??': 2,
  '||': 3,
  '&&': 4,
  '==': 5,
  '!=': 5,
  '<': 6,
  '<=': 6,
  '>': 6,
  '>=': 6,
  '+': 7,
  '-': 7,
  '*': 8,
  '/': 8,
  '%': 8,
};

export const findIn = <T extends string>(
  values: readonly T[],
  text: string,
): T | undefined => values.find((value) => value === text);

export const isBinaryOperator = (text: string): text is BinaryOperator =>
  text in BINARY_PRECEDENCE;
export const UNARY_PRECEDENCE = 9;

export class ParseAbort extends Error {}

export const joinSpans = (first: Span, last: Span): Span => ({
  start: first.start,
  end: last.end,
});

export const parseColor = (digits: string): number => {
  const expanded =
    digits.length === 3
      ? digits
          .split('')
          .map((digit) => digit + digit)
          .join('')
      : digits;
  const withAlpha = expanded.length === 6 ? `${expanded}ff` : expanded;
  return Number.parseInt(withAlpha, 16) >>> 0;
};
