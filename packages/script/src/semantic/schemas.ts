import { ALLOWS, FILLS, SIZINGS } from './strategy-settings';
import type {
  DrawShape,
  OutputKind,
  Qualifier,
  ScriptKind,
} from '../syntax/ast';

export type PropertyType =
  | 'color'
  | 'int'
  | 'number'
  | 'bool'
  | 'text'
  | 'enum'
  | 'texts';

interface PropertySchema {
  type: PropertyType;
  needs: Qualifier;
  values?: readonly string[];
  fallback: string | number | boolean;
}

export type Schema = Readonly<Record<string, PropertySchema>>;

const color = (fallback: number, needs: Qualifier = 'bar'): PropertySchema => ({
  type: 'color',
  needs,
  fallback,
});

const enumeration = (
  values: readonly string[],
  fallback: string,
): PropertySchema => ({
  type: 'enum',
  needs: 'param',
  values,
  fallback,
});

const number = (fallback: number): PropertySchema => ({
  type: 'number',
  needs: 'bar',
  fallback,
});

const integer = (fallback: number): PropertySchema => ({
  type: 'int',
  needs: 'param',
  fallback,
});

export const SERIES_STYLES = [
  'line',
  'step',
  'bars',
  'columns',
  'dots',
  'cross',
  'area',
] as const;
export const LINE_STYLES = ['solid', 'dashed', 'dotted'] as const;
export const MARK_SHAPES = [
  'cross',
  'x',
  'circle',
  'triangleUp',
  'triangleDown',
  'flag',
  'diamond',
  'square',
  'arrowUp',
  'arrowDown',
  'labelUp',
  'labelDown',
] as const;
export const MARK_PLACES = ['above', 'below', 'top', 'bottom'] as const;
export const TRACE_LEVELS = ['info', 'warn', 'error'] as const;
export const MARK_SIZES = ['tiny', 'small', 'normal', 'large', 'huge'] as const;
export const EXTENDS = ['none', 'left', 'right', 'both'] as const;
export const ARROWS = ['none', 'start', 'end', 'both'] as const;
export const NOTE_PLACES = [
  'right',
  'left',
  'above',
  'below',
  'center',
] as const;

export const FADES = ['none', 'down', 'up'] as const;
export const CANDLE_STYLES = ['candles', 'bars', 'hollow'] as const;
export const CORNERS = [
  'topLeft',
  'topCenter',
  'topRight',
  'middleLeft',
  'middleCenter',
  'middleRight',
  'bottomLeft',
  'bottomCenter',
  'bottomRight',
] as const;

export const OUTPUT_SCHEMAS: Readonly<Record<OutputKind, Schema>> = {
  show: {
    color: color(0x2962ffff),
    width: integer(1),
    style: enumeration(SERIES_STYLES, 'line'),
    offset: integer(0),
  },
  level: {
    color: color(0x787b86ff, 'param'),
    width: integer(1),
    style: enumeration(LINE_STYLES, 'dashed'),
  },
  fill: { color: color(0x2962ff33), fade: enumeration(FADES, 'none') },
  shade: { color: color(0x787b8626) },
  candle: {
    color: color(0x2962ffff),
    wick: color(0x787b86ff),
    border: color(0x00000000),
    style: enumeration(CANDLE_STYLES, 'candles'),
  },
  paintbar: { color: color(0x787b86ff) },
  mark: {
    shape: enumeration(MARK_SHAPES, 'circle'),
    place: enumeration(MARK_PLACES, 'above'),
    color: color(0x2962ffff),
    text: { type: 'text', needs: 'param', fallback: '' },
    textColor: color(0x787b86ff, 'param'),
    size: enumeration(MARK_SIZES, 'small'),
  },
  alert: { message: { type: 'text', needs: 'bar', fallback: '' } },
  trace: {
    message: { type: 'text', needs: 'bar', fallback: '' },
    level: enumeration(TRACE_LEVELS, 'info'),
  },
  draw: {},
  enter: {
    size: number(NaN),
    stop: number(NaN),
    target: number(NaN),
    trail: number(NaN),
    risk: number(NaN),
    breakeven: number(NaN),
    hold: number(NaN),
    limit: number(NaN),
    trigger: number(NaN),
    expire: integer(1),
    group: { type: 'text', needs: 'param', fallback: '' },
  },
  exit: { size: number(NaN) },
  cancel: {},
};

const IDENTITY: Schema = {
  key: { type: 'text', needs: 'bar', fallback: '' },
  remove: { type: 'bool', needs: 'bar', fallback: false },
};

export const DRAW_SCHEMAS: Readonly<Record<DrawShape, Schema>> = {
  line: {
    ...IDENTITY,
    color: color(0x2962ffff),
    width: integer(2),
    style: enumeration(LINE_STYLES, 'solid'),
    extend: enumeration(EXTENDS, 'none'),
    arrow: enumeration(ARROWS, 'none'),
  },
  box: {
    ...IDENTITY,
    color: color(0x2962ffff),
    fill: color(0x2962ff26),
    width: integer(1),
    style: enumeration(LINE_STYLES, 'solid'),
    extend: enumeration(EXTENDS, 'none'),
  },
  ellipse: {
    ...IDENTITY,
    color: color(0x2962ffff),
    fill: color(0x2962ff26),
    width: integer(1),
    style: enumeration(LINE_STYLES, 'solid'),
  },
  note: {
    ...IDENTITY,
    text: { type: 'text', needs: 'bar', fallback: '' },
    color: color(0xd1d4dcff),
    fill: color(0x00000000),
    border: color(0x00000000),
    detail: { type: 'bool', needs: 'const', fallback: false },
    size: enumeration(MARK_SIZES, 'normal'),
    place: enumeration(NOTE_PLACES, 'right'),
  },
  path: {
    ...IDENTITY,
    color: color(0x2962ffff),
    fill: color(0x00000000),
    width: integer(2),
    style: enumeration(LINE_STYLES, 'solid'),
    closed: { type: 'bool', needs: 'const', fallback: false },
  },
  cell: {
    ...IDENTITY,
    text: { type: 'text', needs: 'bar', fallback: '' },
    color: color(0xd1d4dcff),
    fill: color(0x00000000),
    border: color(0x00000000),
    size: enumeration(MARK_SIZES, 'normal'),
    corner: enumeration(CORNERS, 'topRight'),
  },
};

export const HEADER_SCHEMAS: Readonly<Record<ScriptKind, Schema>> = {
  indicator: {
    overlay: { type: 'bool', needs: 'const', fallback: false },
    precision: { type: 'int', needs: 'const', fallback: 0 },
    short: { type: 'text', needs: 'const', fallback: '' },
  },
  strategy: {
    overlay: { type: 'bool', needs: 'const', fallback: true },
    precision: { type: 'int', needs: 'const', fallback: 0 },
    short: { type: 'text', needs: 'const', fallback: '' },
    capital: { type: 'number', needs: 'const', fallback: 10_000 },
    commission: { type: 'number', needs: 'const', fallback: 0 },
    slippage: { type: 'number', needs: 'const', fallback: 0 },
    size: { type: 'number', needs: 'const', fallback: 100 },
    sizing: enumeration(SIZINGS, 'percent'),
    pyramiding: { type: 'int', needs: 'const', fallback: 1 },
    leverage: { type: 'number', needs: 'const', fallback: 1 },
    fill: enumeration(FILLS, 'nextOpen'),
    allow: enumeration(ALLOWS, 'both'),
    maxDrawdown: { type: 'number', needs: 'const', fallback: 0 },
    maxDailyLoss: { type: 'number', needs: 'const', fallback: 0 },
    maxLossStreak: { type: 'int', needs: 'const', fallback: 0 },
    maxDailyOrders: { type: 'int', needs: 'const', fallback: 0 },
    maintenance: { type: 'number', needs: 'const', fallback: 0 },
  },
  library: {},
  tool: {
    overlay: { type: 'bool', needs: 'const', fallback: true },
  },
};

const labelling: Schema = {
  label: { type: 'text', needs: 'const', fallback: '' },
  group: { type: 'text', needs: 'const', fallback: '' },
  inline: { type: 'text', needs: 'const', fallback: '' },
  tab: { type: 'text', needs: 'const', fallback: '' },
  tooltip: { type: 'text', needs: 'const', fallback: '' },
};

const numeric: Schema = {
  ...labelling,
  min: { type: 'number', needs: 'const', fallback: 0 },
  max: { type: 'number', needs: 'const', fallback: 0 },
  step: { type: 'number', needs: 'const', fallback: 0 },
};

export const PARAM_SCHEMAS: Readonly<Record<string, Schema>> = {
  int: numeric,
  number: numeric,
  bool: labelling,
  text: {
    ...labelling,
    options: { type: 'texts', needs: 'const', fallback: '' },
  },
  color: labelling,
  source: labelling,
  percent: numeric,
  session: labelling,
};
