export type SeriesStyle =
  | 'line'
  | 'step'
  | 'bars'
  | 'columns'
  | 'dots'
  | 'cross'
  | 'area';
export type LineStyle = 'solid' | 'dashed' | 'dotted';
export type MarkShape =
  | 'cross'
  | 'x'
  | 'circle'
  | 'triangleUp'
  | 'triangleDown'
  | 'flag'
  | 'diamond'
  | 'square'
  | 'arrowUp'
  | 'arrowDown'
  | 'labelUp'
  | 'labelDown';
export type MarkPlace = 'above' | 'below' | 'top' | 'bottom';
export type MarkSize = 'tiny' | 'small' | 'normal' | 'large' | 'huge';
export type DrawKind = 'line' | 'box' | 'ellipse' | 'note' | 'path' | 'cell';
export type TableCorner =
  | 'topLeft'
  | 'topCenter'
  | 'topRight'
  | 'middleLeft'
  | 'middleCenter'
  | 'middleRight'
  | 'bottomLeft'
  | 'bottomCenter'
  | 'bottomRight';
export type DrawArrow = 'none' | 'start' | 'end' | 'both';
export type DrawExtend = 'none' | 'left' | 'right' | 'both';
export type NotePlace = 'right' | 'left' | 'above' | 'below' | 'center';

export interface SeriesOutput {
  kind: 'series';
  id: number;
  title: string;
  style: SeriesStyle;
  width: number;
  offset: number;
  color: number;
  colors: (number | undefined)[];
  values: number[];
}

export interface LevelOutput {
  kind: 'level';
  id: number;
  title: string;
  price: number;
  color: number;
  style: LineStyle;
  width: number;
}

export type BandFade = 'none' | 'down' | 'up';

export interface BandOutput {
  kind: 'band';
  fade: BandFade;
  id: number;
  title: string;
  color: number;
  colors: (number | undefined)[];
  upper: number[];
  lower: number[];
}

export interface ShadeOutput {
  kind: 'shade';
  id: number;
  title: string;
  color: number;
  colors: (number | undefined)[];
  active: boolean[];
}

export interface PaintbarOutput {
  kind: 'paintbar';
  id: number;
  title: string;
  color: number;
  colors: (number | undefined)[];
  active: boolean[];
}

export type CandleStyle = 'candles' | 'bars' | 'hollow';

export interface CandleOutput {
  kind: 'candle';
  id: number;
  title: string;
  style: CandleStyle;
  color: number;
  wick: number;
  border: number;
  colors: (number | undefined)[];
  wicks: (number | undefined)[];
  borders: (number | undefined)[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
}

export interface MarkOutput {
  kind: 'mark';
  id: number;
  title: string;
  shape: MarkShape;
  place: MarkPlace;
  color: number;
  textColor: number;
  text: string;
  size: MarkSize;
  bars: number[];
  colors: (number | undefined)[];
}

export interface DrawItem {
  bar: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number | undefined;
  fill: number | undefined;
  text: string;
}

export interface DrawOutput {
  kind: 'draw';
  id: number;
  title: string;
  shape: DrawKind;
  color: number;
  fill: number;
  border: number;
  detail: boolean;
  width: number;
  style: LineStyle;
  extend: DrawExtend;
  arrow: DrawArrow;
  size: MarkSize;
  place: NotePlace;
  corner: TableCorner;
  closed: boolean;
  items: DrawItem[];
}

export type Output =
  | SeriesOutput
  | LevelOutput
  | BandOutput
  | ShadeOutput
  | PaintbarOutput
  | CandleOutput
  | MarkOutput
  | DrawOutput;

export interface OrderSignal {
  bar: number;
  action: 'enter' | 'exit' | 'cancel';
  side: 'long' | 'short' | undefined;
  label: string;
  size: number;
  stop: number;
  target: number;
  trail: number;
  risk: number;
  breakeven: number;
  hold: number;
  named: boolean;
  limit: number;
  trigger: number;
  expire: number;
  group: string;
}

export interface TraceEvent {
  bar: number;
  title: string;
  message: string;
  level: 'info' | 'warn' | 'error';
}

export interface AlertEvent {
  bar: number;
  title: string;
  message: string;
}
