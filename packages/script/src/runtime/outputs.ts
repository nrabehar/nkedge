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

export interface BandOutput {
  kind: 'band';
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

export type Output =
  | SeriesOutput
  | LevelOutput
  | BandOutput
  | ShadeOutput
  | MarkOutput;

export interface AlertEvent {
  bar: number;
  title: string;
  message: string;
}
