import { PALETTE } from '../stdlib/color';
import {
  ADDITIVE,
  AND,
  COMPARISON,
  EQUALITY,
  MULTIPLICATIVE,
  OR,
} from './emit';

export interface Scope {
  lines: string[];
  pending: string[];
  indent: number;
}

export interface Plot {
  draw: string;
  label: string;
  buffers: string[];
  colorBuffer?: string;
  colors: string[];
  width?: string;
  style?: string;
  arrow?: number;
  shift?: string;
  arrowShift?: number;
}

export interface Level {
  value: string;
  label: string;
  color?: string;
  style: string;
  width?: string;
}

export const BINARY_TEXT: Readonly<Record<string, [string, number]>> = {
  '||': ['||', OR],
  '&&': ['&&', AND],
  '==': ['==', EQUALITY],
  '!=': ['!=', EQUALITY],
  '<': ['<', COMPARISON],
  '<=': ['<=', COMPARISON],
  '>': ['>', COMPARISON],
  '>=': ['>=', COMPARISON],
  '+': ['+', ADDITIVE],
  '-': ['-', ADDITIVE],
  '*': ['*', MULTIPLICATIVE],
};

export const COLOR_NAMES: ReadonlySet<number> = new Set(Object.values(PALETTE));

export const colorLiteral = (rgba: number): string => {
  const red = (rgba >>> 24) & 255;
  const green = (rgba >>> 16) & 255;
  const blue = (rgba >>> 8) & 255;
  return `C'${String(red)},${String(green)},${String(blue)}'`;
};

export const hasAlpha = (rgba: number): boolean => (rgba & 255) !== 255;

export const numberLiteral = (value: number): string =>
  Number.isInteger(value) ? value.toFixed(1) : String(value);

export const TRIVIAL = /^(?:-?\d+(?:\.\d+)?|_?\w+|\w+\[bar\])$/;

export const MQL5_NOTE_SIZES: Readonly<Record<string, number>> = {
  normal: 10,
  tiny: 7,
  small: 8,
  large: 14,
  huge: 20,
};

export const MQL5_NOTE_ANCHORS: Readonly<Record<string, string>> = {
  right: 'ANCHOR_LEFT',
  left: 'ANCHOR_RIGHT',
  above: 'ANCHOR_LOWER',
  below: 'ANCHOR_UPPER',
  center: 'ANCHOR_CENTER',
};

export const DEFAULTS: Readonly<Record<string, string>> = {
  double: 'NK_NA',
  bool: 'false',
  string: '""',
  color: 'clrNONE',
};
