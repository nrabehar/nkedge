import type { Expression } from '../syntax/ast';
import type { Type } from '../semantic/types';

export interface Operand {
  text: string;
  whole: string;
  node: Expression | undefined;
  type: Type | undefined;
}

interface PureContext {
  use: (key: string) => void;
  warn: (code: string, message: string) => void;
  fail: (code: string, message: string) => void;
}

interface PureCall {
  args: readonly (Operand | undefined)[];
  rest: readonly Operand[];
  context: PureContext;
}

export type PureLowering = (call: PureCall) => string;

const text = (call: PureCall, index: number, fallback = 'NK_NA'): string =>
  call.args[index]?.text ?? fallback;

const whole = (call: PureCall, index: number, fallback: string): string =>
  call.args[index]?.whole ?? fallback;

const direct =
  (name: string): PureLowering =>
  (call) =>
    `${name}(${text(call, 0)})`;

const helper =
  (key: string, render: PureLowering): PureLowering =>
  (call) => {
    call.context.use(key);
    return render(call);
  };

const chain =
  (key: string): PureLowering =>
  (call) => {
    call.context.use(key);
    const values = [
      ...call.args.flatMap((item) => (item ? [item.text] : [])),
      ...call.rest.map((item) => item.text),
    ];
    return values
      .slice(0, -1)
      .reduceRight(
        (accumulated, value) => `${key}(${value}, ${accumulated})`,
        values[values.length - 1] ?? 'NK_NA',
      );
  };

const isNumeric = (operand: Operand | undefined): boolean =>
  operand?.type?.kind === 'primitive' &&
  (operand.type.name === 'number' || operand.type.name === 'int');

const isText = (operand: Operand | undefined): boolean =>
  operand?.type?.kind === 'primitive' && operand.type.name === 'text';

const isBool = (operand: Operand | undefined): boolean =>
  operand?.type?.kind === 'primitive' && operand.type.name === 'bool';

const patternDigits = (operand: Operand | undefined): number | undefined => {
  const node = operand?.node;
  if (node?.kind !== 'string') return undefined;
  const decimals = /\.(#+|0+)$/.exec(node.value)?.[1]?.length;
  return decimals ?? 0;
};

const formatted: PureLowering = (call) => {
  const subject = call.args[0];
  if (isText(subject)) return text(call, 0, '""');
  if (isBool(subject)) return `(${text(call, 0)} ? "true" : "false")`;
  if (!isNumeric(subject)) return `ColorToString(${text(call, 0)}, true)`;
  call.context.use('nk_fmt');
  const pattern = call.args[1];
  if (pattern && patternDigits(pattern) === undefined) {
    call.context.fail(
      'E100',
      'MQL5 export needs the fmt pattern to be a written-out text',
    );
  }
  return `nk_fmt(${text(call, 0)}, ${String(patternDigits(pattern) ?? -1)})`;
};

const formattedPrice: PureLowering = (call) => {
  call.context.use('nk_fmt');
  return `nk_fmt(${text(call, 0)}, _Digits)`;
};

export const MQL5_PURE: Readonly<Record<string, PureLowering>> = {
  abs: direct('MathAbs'),
  ceil: direct('MathCeil'),
  floor: direct('MathFloor'),
  sqrt: direct('MathSqrt'),
  log: direct('MathLog'),
  log10: direct('MathLog10'),
  exp: direct('MathExp'),
  sin: direct('MathSin'),
  cos: direct('MathCos'),
  tan: direct('MathTan'),
  asin: direct('MathArcsin'),
  acos: direct('MathArccos'),
  atan: direct('MathArctan'),
  sign: helper('nk_sign', (call) => `nk_sign(${text(call, 0)})`),
  round: (call) => {
    if (call.args[1]) {
      call.context.use('nk_round');
      return `nk_round(${text(call, 0)}, ${whole(call, 1, '0')})`;
    }
    call.context.use('nk_round0');
    return `nk_round0(${text(call, 0)})`;
  },
  pow: (call) => `MathPow(${text(call, 0)}, ${text(call, 1)})`,
  clamp: helper(
    'nk_clamp',
    (call) => `nk_clamp(${text(call, 0)}, ${text(call, 1)}, ${text(call, 2)})`,
  ),
  roundTick: helper(
    'nk_tick_round',
    (call) => `nk_tick_round(${text(call, 0)})`,
  ),
  max: chain('nk_max'),
  min: chain('nk_min'),
  avg: (call) => {
    const values = [
      ...call.args.flatMap((item) => (item ? [item.text] : [])),
      ...call.rest.map((item) => item.text),
    ];
    return `(${values.join(' + ')}) / ${String(values.length)}.0`;
  },
  missing: (call) => {
    if (!isNumeric(call.args[0])) return 'false';
    call.context.use('nk_na');
    return `nk_na(${text(call, 0)})`;
  },
  toInt: helper('nk_trunc', (call) => `nk_trunc(${text(call, 0)})`),
  alpha: (call) => {
    call.context.warn(
      'W100',
      'MQL5 colors have no transparency; the opacity is dropped',
    );
    return text(call, 0, 'clrNONE');
  },
  rgb: (call) => {
    if (call.args[3]) {
      call.context.warn(
        'W100',
        'MQL5 colors have no transparency; the opacity is dropped',
      );
    }
    call.context.use('nk_rgb');
    return `nk_rgb(${text(call, 0, '0')}, ${text(call, 1, '0')}, ${text(call, 2, '0')})`;
  },
  gradient: helper(
    'nk_gradient',
    (call) =>
      `nk_gradient(${text(call, 0)}, ${text(call, 1)}, ${text(call, 2)}, ${text(call, 3, 'clrNONE')}, ${text(call, 4, 'clrNONE')})`,
  ),
  redOf: helper('nk_channel', (call) => `nk_channel(${text(call, 0)}, 0)`),
  greenOf: helper('nk_channel', (call) => `nk_channel(${text(call, 0)}, 8)`),
  blueOf: helper('nk_channel', (call) => `nk_channel(${text(call, 0)}, 16)`),
  fmt: formatted,
  fmtPrice: formattedPrice,
  parseNumber: helper('nk_parse', (call) => `nk_parse(${text(call, 0, '""')})`),
  len: (call) => `(double)StringLen(${text(call, 0, '""')})`,
  upper: helper('nk_upper', (call) => `nk_upper(${text(call, 0, '""')})`),
  lower: helper('nk_lower', (call) => `nk_lower(${text(call, 0, '""')})`),
  trim: helper('nk_trim', (call) => `nk_trim(${text(call, 0, '""')})`),
  contains: (call) =>
    `(StringFind(${text(call, 0, '""')}, ${text(call, 1, '""')}) >= 0)`,
  startsWith: (call) =>
    `(StringFind(${text(call, 0, '""')}, ${text(call, 1, '""')}) == 0)`,
  endsWith: helper(
    'nk_ends',
    (call) => `nk_ends(${text(call, 0, '""')}, ${text(call, 1, '""')})`,
  ),
  replace: helper(
    'nk_replace',
    (call) =>
      `nk_replace(${text(call, 0, '""')}, ${text(call, 1, '""')}, ${text(call, 2, '""')})`,
  ),
  slice: helper(
    'nk_slice',
    (call) =>
      `nk_slice(${text(call, 0, '""')}, ${whole(call, 1, '0')}, ${whole(call, 2, '2147483647')})`,
  ),
};

export interface StatefulCall {
  series: (index: number) => string;
  scalar: (index: number, fallback: string) => string;
  whole: (index: number, fallback: string) => string;
  out: readonly string[];
  tmp: readonly string[];
  trueRange: () => string;
}

export interface StatefulLowering {
  scratch: number;
  helpers: readonly string[];
  procedure?: true;
  build: (call: StatefulCall) => string;
}

const windowed = (
  helperName: string,
  extra: (call: StatefulCall) => string = () => '',
): StatefulLowering => ({
  scratch: 0,
  helpers: [helperName],
  build: (call) =>
    `${helperName}(${call.series(0)}, bar, ${call.whole(1, '1')}${extra(call)})`,
});

const recurrent = (helperName: string): StatefulLowering => ({
  scratch: 0,
  helpers: [helperName],
  build: (call) =>
    `${helperName}(${call.series(0)}, ${call.out[0] ?? ''}, bar, ${call.whole(1, '1')})`,
});

const crossing = (helperName: string): StatefulLowering => ({
  scratch: 0,
  helpers: [helperName],
  build: (call) => `${helperName}(${call.series(0)}, ${call.series(1)}, bar)`,
});

const trend = (up: boolean): StatefulLowering => ({
  scratch: 0,
  helpers: ['nk_trend'],
  build: (call) =>
    `nk_trend(${call.series(0)}, bar, ${call.whole(1, '1')}, ${String(up)})`,
});

const pivot = (high: boolean): StatefulLowering => ({
  scratch: 0,
  helpers: ['nk_pivot'],
  build: (call) =>
    `nk_pivot(${call.series(0)}, bar, ${call.whole(1, '1')}, ${call.whole(2, '1')}, ${String(high)})`,
});

const extremeBar = (high: boolean): StatefulLowering => ({
  scratch: 0,
  helpers: ['nk_extreme_bar'],
  build: (call) =>
    `nk_extreme_bar(${call.series(0)}, bar, ${call.whole(1, '1')}, ${String(high)})`,
});

export const MQL5_STATEFUL: Readonly<Record<string, StatefulLowering>> = {
  sma: windowed('nk_sma'),
  sum: windowed('nk_sum'),
  ema: recurrent('nk_ema'),
  wilder: recurrent('nk_rma'),
  wma: windowed('nk_wma'),
  hma: {
    scratch: 1,
    helpers: ['nk_hma'],
    build: (call) =>
      `nk_hma(${call.series(0)}, ${call.out[0] ?? ''}, ${call.tmp[0] ?? ''}, bar, ${call.whole(1, '1')})`,
  },
  vwma: {
    scratch: 0,
    helpers: ['nk_vwma'],
    build: (call) =>
      `nk_vwma(${call.series(0)}, tick_volume, bar, ${call.whole(1, '1')})`,
  },
  highest: windowed('nk_highest'),
  lowest: windowed('nk_lowest'),
  highestBar: extremeBar(true),
  lowestBar: extremeBar(false),
  change: windowed('nk_change'),
  rate: windowed('nk_rate'),
  stdev: windowed('nk_stdev', (call) => `, ${call.scalar(2, 'true')}`),
  linreg: windowed('nk_linreg', (call) => `, ${call.whole(2, '0')}`),
  spread: windowed('nk_spread'),
  rsi: {
    scratch: 4,
    helpers: ['nk_rsi'],
    build: (call) =>
      `nk_rsi(${call.series(0)}, ${call.out[0] ?? ''}, ${call.tmp.join(', ')}, bar, ${call.whole(1, '1')})`,
  },
  atr: {
    scratch: 0,
    helpers: ['nk_rma'],
    build: (call) =>
      `nk_rma(${call.trueRange()}, ${call.out[0] ?? ''}, bar, ${call.whole(0, '1')})`,
  },
  cci: windowed('nk_cci'),
  stoch: {
    scratch: 0,
    helpers: ['nk_stoch'],
    build: (call) =>
      `nk_stoch(${call.series(0)}, ${call.series(1)}, ${call.series(2)}, bar, ${call.whole(3, '1')})`,
  },
  mfi: {
    scratch: 0,
    helpers: ['nk_mfi'],
    build: (call) =>
      `nk_mfi(${call.series(0)}, ${call.series(2)}, bar, ${call.whole(1, '1')})`,
  },
  macd: {
    scratch: 2,
    helpers: ['nk_macd'],
    procedure: true,
    build: (call) =>
      `nk_macd(${call.series(0)}, ${call.out.join(', ')}, ${call.tmp.join(', ')}, bar, ${call.whole(1, '1')}, ${call.whole(2, '1')}, ${call.whole(3, '1')})`,
  },
  bollinger: {
    scratch: 0,
    helpers: ['nk_bollinger'],
    procedure: true,
    build: (call) =>
      `nk_bollinger(${call.series(0)}, ${call.out.join(', ')}, bar, ${call.whole(1, '1')}, ${call.scalar(2, '1.0')})`,
  },
  supertrend: {
    scratch: 3,
    helpers: ['nk_supertrend'],
    procedure: true,
    build: (call) =>
      `nk_supertrend(high, low, close, ${call.trueRange()}, ${call.out.join(', ')}, ${call.tmp.join(', ')}, bar, ${call.scalar(0, '1.0')}, ${call.whole(1, '1')})`,
  },
  psar: {
    scratch: 3,
    helpers: ['nk_psar'],
    build: (call) =>
      `nk_psar(high, low, close, ${call.tmp.join(', ')}, ${call.out[0] ?? ''}, bar, ${call.scalar(0, '0.02')}, ${call.scalar(1, '0.02')}, ${call.scalar(2, '0.2')})`,
  },
  running: {
    scratch: 0,
    helpers: ['nk_running'],
    build: (call) => `nk_running(${call.series(0)}, ${call.out[0] ?? ''}, bar)`,
  },
  carry: {
    scratch: 0,
    helpers: ['nk_carry'],
    build: (call) => `nk_carry(${call.series(0)}, ${call.out[0] ?? ''}, bar)`,
  },
  obv: {
    scratch: 0,
    helpers: ['nk_obv'],
    build: (call) => `nk_obv(close, tick_volume, ${call.out[0] ?? ''}, bar)`,
  },
  vwap: {
    scratch: 2,
    helpers: ['nk_vwap'],
    build: (call) =>
      `nk_vwap(${call.series(0)}, time, tick_volume, ${call.tmp.join(', ')}, ${call.out[0] ?? ''}, bar)`,
  },
  latest: {
    scratch: 1,
    helpers: ['nk_latest'],
    build: (call) =>
      `nk_latest(${call.series(0)}, ${call.series(1)}, ${call.tmp[0] ?? ''}, bar, ${call.whole(2, '0')})`,
  },
  barsSince: {
    scratch: 0,
    helpers: ['nk_bars_since'],
    build: (call) =>
      `nk_bars_since(${call.series(0)}, ${call.out[0] ?? ''}, bar)`,
  },
  crossover: crossing('nk_crossover'),
  crossunder: crossing('nk_crossunder'),
  crosses: crossing('nk_crosses'),
  rising: trend(true),
  falling: trend(false),
  pivotHigh: pivot(true),
  pivotLow: pivot(false),
};

export const MQL5_VALUES: Readonly<Record<string, string>> = {
  volume: '((double)tick_volume[bar])',
  mid: '((high[bar] + low[bar]) / 2.0)',
  typical: '((high[bar] + low[bar] + close[bar]) / 3.0)',
  average: '((open[bar] + high[bar] + low[bar] + close[bar]) / 4.0)',
  weighted: '((high[bar] + low[bar] + 2.0 * close[bar]) / 4.0)',
  time: '((double)time[bar] * 1000.0)',
  closeTime: '((double)time[bar] + PeriodSeconds()) * 1000.0',
  barIndex: '((double)bar)',
  isFirst: '(bar == 0)',
  isLast: '(bar == rates_total - 1)',
  isLive: '(bar == rates_total - 1)',
  pi: 'M_PI',
  e: 'M_E',
  'symbol.ticker': '_Symbol',
  'symbol.currency': 'SymbolInfoString(_Symbol, SYMBOL_CURRENCY_PROFIT)',
  'symbol.tick': 'SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE)',
  'frame.seconds': '((double)PeriodSeconds())',
  'frame.label': 'nk_frame()',
  'frame.isIntraday': '(PeriodSeconds() < 86400)',
};

export const MQL5_RAW_SERIES: ReadonlySet<string> = new Set([
  'open',
  'high',
  'low',
  'close',
]);

export const MQL5_SOURCES: Readonly<Record<string, string>> = {
  open: 'NK_SRC_OPEN',
  high: 'NK_SRC_HIGH',
  low: 'NK_SRC_LOW',
  close: 'NK_SRC_CLOSE',
  volume: 'NK_SRC_VOLUME',
  mid: 'NK_SRC_MID',
  typical: 'NK_SRC_TYPICAL',
  average: 'NK_SRC_AVERAGE',
  weighted: 'NK_SRC_WEIGHTED',
};

export interface SeriesStyle {
  draw: string;
  arrow?: number;
  zero?: true;
  warning?: string;
}

export const MQL5_SERIES_STYLES: Readonly<Record<string, SeriesStyle>> = {
  line: { draw: 'DRAW_LINE' },
  step: {
    draw: 'DRAW_LINE',
    warning: 'MQL5 has no step line; it is drawn as a plain line',
  },
  bars: { draw: 'DRAW_HISTOGRAM' },
  columns: { draw: 'DRAW_HISTOGRAM' },
  dots: { draw: 'DRAW_ARROW', arrow: 159 },
  cross: { draw: 'DRAW_ARROW', arrow: 251 },
  area: { draw: 'DRAW_FILLING', zero: true },
};

export const MQL5_LINE_STYLES: Readonly<Record<string, string>> = {
  solid: 'STYLE_SOLID',
  dashed: 'STYLE_DASH',
  dotted: 'STYLE_DOT',
};

export const MQL5_SHAPES: Readonly<Record<string, number>> = {
  cross: 251,
  x: 251,
  circle: 108,
  triangleUp: 241,
  triangleDown: 242,
  flag: 226,
  diamond: 119,
  square: 110,
  arrowUp: 233,
  arrowDown: 234,
  labelUp: 233,
  labelDown: 234,
};

export const MQL5_RESERVED: ReadonlySet<string> = new Set([
  'bool',
  'char',
  'uchar',
  'short',
  'ushort',
  'int',
  'uint',
  'long',
  'ulong',
  'float',
  'double',
  'string',
  'color',
  'datetime',
  'void',
  'enum',
  'struct',
  'class',
  'union',
  'template',
  'typename',
  'input',
  'extern',
  'static',
  'const',
  'virtual',
  'public',
  'private',
  'protected',
  'this',
  'new',
  'delete',
  'sizeof',
  'typedef',
  'operator',
  'return',
  'break',
  'continue',
  'for',
  'while',
  'do',
  'if',
  'else',
  'switch',
  'case',
  'default',
  'true',
  'false',
  'NULL',
  'bar',
  'first',
  'time',
  'open',
  'high',
  'low',
  'close',
  'tick_volume',
  'volume',
  'spread',
  'rates_total',
  'prev_calculated',
  'Alert',
  'Print',
  'Comment',
  'Bars',
  'Digits',
  'Point',
  'Period',
  'Symbol',
  'fabs',
  'acos',
  'asin',
  'atan',
  'atan2',
  'ceil',
  'cos',
  'exp',
  'floor',
  'log',
  'log10',
  'fmod',
  'pow',
  'sin',
  'sqrt',
  'tan',
  'fmax',
  'fmin',
  'abs',
  'round',
  'EMPTY_VALUE',
  'M_PI',
  'M_E',
]);
