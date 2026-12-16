import type { Expression } from '../syntax/ast';

export interface Operand {
  text: string;
  node: Expression | undefined;
}

export type Translation = (
  args: readonly (Operand | undefined)[],
  rest: readonly Operand[],
) => string;

const texts = (args: readonly (Operand | undefined)[]): string[] =>
  args.flatMap((argument) => (argument ? [argument.text] : []));

const same =
  (name: string): Translation =>
  (args, rest) =>
    `${name}(${[...texts(args), ...rest.map((item) => item.text)].join(', ')})`;

const fixed =
  (name: string, count: number): Translation =>
  (args) =>
    `${name}(${texts(args.slice(0, count)).join(', ')})`;

const transparency = (opacity: Operand | undefined): string => {
  const node = opacity?.node;
  if (node?.kind === 'number')
    return String(Math.round((1 - node.value) * 100));
  return `(1 - ${opacity?.text ?? '1'}) * 100`;
};

export const PINE_FUNCTIONS: Readonly<Record<string, Translation>> = {
  sma: same('ta.sma'),
  ema: same('ta.ema'),
  wilder: same('ta.rma'),
  wma: same('ta.wma'),
  hma: same('ta.hma'),
  vwma: same('ta.vwma'),
  highest: same('ta.highest'),
  lowest: same('ta.lowest'),
  highestBar: same('ta.highestbars'),
  lowestBar: same('ta.lowestbars'),
  change: same('ta.change'),
  rate: same('ta.roc'),
  stdev: same('ta.stdev'),
  linreg: (args) =>
    `ta.linreg(${args[0]?.text ?? ''}, ${args[1]?.text ?? ''}, ${args[2]?.text ?? '0'})`,
  spread: same('ta.range'),
  rsi: same('ta.rsi'),
  atr: same('ta.atr'),
  cci: same('ta.cci'),
  stoch: same('ta.stoch'),
  mfi: fixed('ta.mfi', 2),
  macd: same('ta.macd'),
  bollinger: same('ta.bb'),
  supertrend: same('ta.supertrend'),
  psar: (args) =>
    `ta.sar(${args[0]?.text ?? '0.02'}, ${args[1]?.text ?? '0.02'}, ${args[2]?.text ?? '0.2'})`,
  running: same('ta.cum'),
  obv: () => 'ta.obv',
  vwap: same('ta.vwap'),
  latest: (args) =>
    `ta.valuewhen(${args[1]?.text ?? 'false'}, ${args[0]?.text ?? 'na'}, ${args[2]?.text ?? '0'})`,
  barsSince: same('ta.barssince'),
  crossover: same('ta.crossover'),
  crossunder: same('ta.crossunder'),
  crosses: same('ta.cross'),
  rising: same('ta.rising'),
  falling: same('ta.falling'),
  pivotHigh: same('ta.pivothigh'),
  pivotLow: same('ta.pivotlow'),
  sum: same('math.sum'),
  carry: same('fixnan'),
  abs: same('math.abs'),
  ceil: same('math.ceil'),
  floor: same('math.floor'),
  sqrt: same('math.sqrt'),
  log: same('math.log'),
  log10: same('math.log10'),
  exp: same('math.exp'),
  sin: same('math.sin'),
  cos: same('math.cos'),
  tan: same('math.tan'),
  asin: same('math.asin'),
  acos: same('math.acos'),
  atan: same('math.atan'),
  sign: same('math.sign'),
  round: same('math.round'),
  pow: same('math.pow'),
  max: same('math.max'),
  min: same('math.min'),
  avg: same('math.avg'),
  clamp: (args) =>
    `math.min(math.max(${args[0]?.text ?? ''}, ${args[1]?.text ?? ''}), ${args[2]?.text ?? ''})`,
  roundTick: same('math.round_to_mintick'),
  missing: same('na'),
  toInt: same('int'),
  alpha: (args) =>
    `color.new(${args[0]?.text ?? ''}, ${transparency(args[1])})`,
  rgb: (args) =>
    `color.rgb(${args[0]?.text ?? '0'}, ${args[1]?.text ?? '0'}, ${args[2]?.text ?? '0'}${
      args[3] ? `, ${transparency(args[3])}` : ''
    })`,
  gradient: same('color.from_gradient'),
  redOf: same('color.r'),
  greenOf: same('color.g'),
  blueOf: same('color.b'),
  fmt: same('str.tostring'),
  fmtPrice: (args) => `str.tostring(${args[0]?.text ?? ''}, format.mintick)`,
  parseNumber: same('str.tonumber'),
  len: same('str.length'),
  upper: same('str.upper'),
  lower: same('str.lower'),
  trim: same('str.trim'),
  contains: same('str.contains'),
  startsWith: same('str.startswith'),
  endsWith: same('str.endswith'),
  replace: same('str.replace_all'),
  slice: same('str.substring'),
};

export const PINE_VALUES: Readonly<Record<string, string>> = {
  open: 'open',
  high: 'high',
  low: 'low',
  close: 'close',
  volume: 'volume',
  mid: 'hl2',
  typical: 'hlc3',
  average: 'ohlc4',
  weighted: 'hlcc4',
  time: 'time',
  closeTime: 'time_close',
  barIndex: 'bar_index',
  isFirst: 'barstate.isfirst',
  isLast: 'barstate.islast',
  isLive: '(barstate.islast and not barstate.isconfirmed)',
  trueRange: 'ta.tr',
  pi: 'math.pi',
  e: 'math.e',
  'symbol.ticker': 'syminfo.ticker',
  'symbol.currency': 'syminfo.currency',
  'symbol.tick': 'syminfo.mintick',
  'frame.seconds': 'timeframe.in_seconds()',
  'frame.label': 'timeframe.period',
  'frame.isIntraday': 'timeframe.isintraday',
};

export const PINE_SERIES_STYLES: Readonly<Record<string, string>> = {
  line: 'plot.style_line',
  step: 'plot.style_stepline',
  bars: 'plot.style_histogram',
  columns: 'plot.style_columns',
  dots: 'plot.style_circles',
  cross: 'plot.style_cross',
  area: 'plot.style_area',
};

export const PINE_LINE_STYLES: Readonly<Record<string, string>> = {
  solid: 'hline.style_solid',
  dashed: 'hline.style_dashed',
  dotted: 'hline.style_dotted',
};

export const PINE_DRAW_STYLES: Readonly<Record<string, string>> = {
  solid: 'line.style_solid',
  dashed: 'line.style_dashed',
  dotted: 'line.style_dotted',
};

export const PINE_ARROWS: Readonly<Record<string, string>> = {
  start: 'line.style_arrow_left',
  end: 'line.style_arrow_right',
  both: 'line.style_arrow_both',
};

export const PINE_EXTENDS: Readonly<Record<string, string>> = {
  none: 'extend.none',
  left: 'extend.left',
  right: 'extend.right',
  both: 'extend.both',
};

export const PINE_SIZES: Readonly<Record<string, string>> = {
  normal: 'size.normal',
  tiny: 'size.tiny',
  small: 'size.small',
  large: 'size.large',
  huge: 'size.huge',
};

export const PINE_NOTE_PLACES: Readonly<Record<string, string>> = {
  right: 'label.style_label_left',
  left: 'label.style_label_right',
  above: 'label.style_label_down',
  below: 'label.style_label_up',
  center: 'label.style_label_center',
};

export const PINE_SHAPES: Readonly<Record<string, string>> = {
  cross: 'shape.cross',
  x: 'shape.xcross',
  circle: 'shape.circle',
  triangleUp: 'shape.triangleup',
  triangleDown: 'shape.triangledown',
  flag: 'shape.flag',
  diamond: 'shape.diamond',
  square: 'shape.square',
  arrowUp: 'shape.arrowup',
  arrowDown: 'shape.arrowdown',
  labelUp: 'shape.labelup',
  labelDown: 'shape.labeldown',
};

export const PINE_PLACES: Readonly<Record<string, string>> = {
  above: 'location.abovebar',
  below: 'location.belowbar',
  top: 'location.top',
  bottom: 'location.bottom',
};

export const PINE_SOURCES: Readonly<Record<string, string>> = {
  open: 'open',
  high: 'high',
  low: 'low',
  close: 'close',
  volume: 'volume',
  mid: 'hl2',
  typical: 'hlc3',
  average: 'ohlc4',
  weighted: 'hlcc4',
};

export const PINE_RESERVED: ReadonlySet<string> = new Set([
  'and',
  'or',
  'not',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'to',
  'by',
  'in',
  'var',
  'varip',
  'import',
  'export',
  'method',
  'type',
  'enum',
  'true',
  'false',
  'na',
  'int',
  'float',
  'bool',
  'string',
  'color',
  'array',
  'matrix',
  'map',
  'line',
  'box',
  'label',
  'table',
  'plot',
  'hline',
  'fill',
  'bgcolor',
  'barcolor',
  'input',
  'alert',
  'math',
  'ta',
  'str',
  'request',
  'strategy',
  'indicator',
  'library',
  'open',
  'high',
  'low',
  'close',
  'volume',
  'time',
  'hl2',
  'hlc3',
  'ohlc4',
  'hlcc4',
  'bar_index',
  'nz',
  'fixnan',
]);
