import { runInNewContext } from 'node:vm';

export interface SimBars {
  time: number[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
}

export interface SimResult {
  buffers: number[][];
  alerts: string[];
}

const SHIMS = `
const EMPTY_VALUE = 1.7976931348623157e308;
const INIT_SUCCEEDED = 0;
const clrNONE = -1;
const M_PI = Math.PI;
const M_E = Math.E;
const _Symbol = 'SIM';
const _Digits = 2;
const DEFAULTS = { double: NaN, bool: false, string: '', color: -1 };
const mkArray = (kind) => Object.assign([], { kind });
const buffers = [];
const alerts = [];
const SetIndexBuffer = (index, array) => { buffers[index] = array; return true; };
const PlotIndexSetInteger = () => true;
const PlotIndexSetString = () => true;
const PlotIndexSetDouble = () => true;
const IndicatorSetInteger = () => true;
const IndicatorSetDouble = () => true;
const IndicatorSetString = () => true;
const Alert = (message) => { alerts.push(message); };
const ArrayResize = (array, size) => {
  while (array.length < size) array.push(DEFAULTS[array.kind]);
  array.length = size;
  return size;
};
const ArraySize = (array) => array.length;
const MathAbs = Math.abs;
const MathCeil = Math.ceil;
const MathFloor = Math.floor;
const MathSqrt = Math.sqrt;
const MathLog = Math.log;
const MathLog10 = Math.log10;
const MathExp = Math.exp;
const MathSin = Math.sin;
const MathCos = Math.cos;
const MathTan = Math.tan;
const MathArcsin = Math.asin;
const MathArccos = Math.acos;
const MathArctan = Math.atan;
const MathPow = Math.pow;
const MathMax = Math.max;
const MathMin = Math.min;
const MathRound = Math.round;
const MathMod = (a, b) => a % b;
const MathIsValidNumber = (x) => Number.isFinite(x);
const PeriodSeconds = () => 3600;
const SymbolInfoDouble = () => 0.01;
const SymbolInfoString = () => 'USD';
const DoubleToString = (value, digits) => value.toFixed(digits);
const IntegerToString = (value) => String(value);
const ColorToString = (value) => String(value);
const StringLen = (text) => text.length;
const StringFind = (text, fragment, start = 0) => text.indexOf(fragment, start);
const StringSubstr = (text, position, length = -1) =>
  length < 0 ? text.substring(position) : text.substr(position, length);
const StringGetCharacter = (text, index) => text.charAt(index);
const StringToDouble = (text) => { const v = Number(text); return Number.isNaN(v) ? 0 : v; };
const nk_at = (array, bar, back) => {
  const k = bar - back;
  return k >= 0 && k < array.length ? array[k] : DEFAULTS[array.kind];
};
`;

const closing = (text: string, open: number): number => {
  const opener = text[open] ?? '';
  const closer = opener === '(' ? ')' : ']';
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === opener) depth += 1;
    if (text[index] === closer) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return text.length - 1;
};

const primaryEnd = (text: string, from: number): number => {
  let index = from;
  while (text[index] === ' ') index += 1;
  if (text[index] === '(') {
    index = closing(text, index) + 1;
  } else {
    while (/[\w.]/.test(text[index] ?? '')) index += 1;
  }
  while (text[index] === '(' || text[index] === '[') {
    index = closing(text, index) + 1;
  }
  return index;
};

const truncate = (line: string): string => {
  let text = line;
  for (;;) {
    const found = text.indexOf('(int)');
    if (found < 0) return text;
    const start = found + 5;
    const end = primaryEnd(text, start);
    text = `${text.slice(0, found)}Math.trunc(${text.slice(start, end).trim()})${text.slice(end)}`;
  }
};

const functionHeader =
  /^(?:int|double|bool|string|color|void)\s+(\w+)\((.*)\)$/;
const arrayDeclaration = /^(double|bool|string|color)\s+(\w+)\[\];$/;

const parameterNames = (list: string): string =>
  list
    .split(',')
    .map((item) => {
      const token = item.trim().split(/[\s&]+/);
      return (token[token.length - 1] ?? '').replace('[]', '');
    })
    .filter((name) => name !== '')
    .join(', ');

const statement = (line: string): string => {
  let text = line
    .replace(/\bC'(\d+),(\d+),(\d+)'/g, (_match, r, g, b) =>
      String(Number(r) | (Number(g) << 8) | (Number(b) << 16)),
    )
    .replace(
      /^(\s*)(?:const\s+)?(?:double|int|bool|string|color|datetime|long|ulong)\s+(?=\w)/,
      '$1let ',
    )
    .replace(/\bfor\((?:int|double)\s+/, 'for(let ')
    .replace(
      /^(\s*)String(ToUpper|ToLower|TrimLeft|TrimRight)\((\w+)\);/,
      (_match, space, kind, name) =>
        `${space}${name} = ${
          kind === 'ToUpper'
            ? `${name}.toUpperCase()`
            : kind === 'ToLower'
              ? `${name}.toLowerCase()`
              : kind === 'TrimLeft'
                ? `${name}.trimStart()`
                : `${name}.trimEnd()`
        };`,
    )
    .replace(
      /\bStringReplace\((\w+), ([^,]+), ([^)]+)\);/,
      '$1 = $1.replaceAll($2, $3);',
    );
  text = truncate(text);
  return text.replace(/\((?:double|long|color|datetime|uint)\)/g, '');
};

const overrideInput = (
  value: string,
  name: string,
  overrides: Readonly<Record<string, string | number | boolean>>,
): string => {
  const replacement = overrides[name];
  if (replacement === undefined) return value;
  return typeof replacement === 'string'
    ? JSON.stringify(replacement)
    : String(replacement);
};

const EXPERT_ONLY = new Set([
  'OnInit',
  'OnTick',
  'OnTradeTransaction',
  'nk_orders',
  'nk_units',
  'nk_volume',
  'nk_price',
  'nk_count',
  'nk_close_positions',
  'nk_cancel',
  'nk_enter',
]);

const transpile = (
  code: string,
  overrides: Readonly<Record<string, string | number | boolean>> = {},
  expert = false,
): string => {
  const lines = code.replaceAll('\r\n', '\n').split('\n');
  const output: string[] = [];
  let index = 0;
  let skipping = false;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    index += 1;
    if (skipping) {
      if (line === '}') skipping = false;
      continue;
    }
    if (
      line.startsWith('#property') ||
      line.startsWith('#include') ||
      line.startsWith('input group')
    ) {
      continue;
    }
    if (
      expert &&
      /^(CTrade\b|datetime nk_last_bar\b|\w+ nk_bars_\w+\[\];)/.test(line)
    )
      continue;
    if (line.startsWith('#define NK_NA')) {
      output.push('const NK_NA = NaN;');
      continue;
    }
    if (line.startsWith('enum ')) {
      let position = 0;
      while ((lines[index] ?? '') !== '};') {
        const name = /(\w+)/.exec(lines[index] ?? '')?.[1];
        if (name && name !== 'enum') {
          output.push(`const ${name} = ${String(position)};`);
          position += 1;
        }
        index += 1;
      }
      index += 1;
      continue;
    }
    const inputMatch = /^input\s+(\w+)\s+(\w+)\s*=\s*(.+?);\s*\/\/.*$/.exec(
      line,
    );
    if (inputMatch) {
      const name = inputMatch[2] ?? '';
      output.push(
        `let ${name} = ${overrideInput(inputMatch[3] ?? '', name, overrides).replace(/\bC'(\d+),(\d+),(\d+)'/g, (_match, r, g, b) => String(Number(r) | (Number(g) << 8) | (Number(b) << 16)))};`,
      );
      continue;
    }
    const declared = arrayDeclaration.exec(line);
    if (declared) {
      output.push(
        `const ${declared[2] ?? ''} = mkArray('${declared[1] ?? ''}');`,
      );
      continue;
    }
    const header = functionHeader.exec(line);
    if (header) {
      const name = header[1] ?? '';
      if (name === 'nk_at' || (expert && EXPERT_ONLY.has(name))) {
        skipping = true;
        continue;
      }
      output.push(`function ${name}(${parameterNames(header[2] ?? '')})`);
      continue;
    }
    output.push(statement(line));
  }
  return output.join('\n');
};

const typed = (values: number[]) =>
  Object.assign([...values], { kind: 'double' });

export const simulate = (
  code: string,
  bars: SimBars,
  overrides: Readonly<Record<string, string | number | boolean>> = {},
): SimResult => {
  const total = bars.close.length;
  const source = transpile(code, overrides);
  const constants = [
    ...new Set(
      source.match(/\b(?:INDICATOR|DRAW|PLOT|STYLE|SYMBOL)_[A-Z_]+\b/g) ?? [],
    ),
  ]
    .map((name) => `const ${name} = 0;`)
    .join('\n');
  const program = `${SHIMS}\n${constants}\n${source}\nOnInit();\nOnCalculate(rates_total, 0, time, open, high, low, close, tick_volume, tick_volume, tick_volume);\nOnCalculate(rates_total, rates_total, time, open, high, low, close, tick_volume, tick_volume, tick_volume);\n({ buffers, alerts });`;
  const result: SimResult = runInNewContext(program, {
    rates_total: total,
    time: bars.time,
    open: typed(bars.open),
    high: typed(bars.high),
    low: typed(bars.low),
    close: typed(bars.close),
    tick_volume: typed(bars.volume),
  });
  return result;
};

export const simulateSignals = (
  code: string,
  bars: SimBars,
  names: readonly string[],
  overrides: Readonly<Record<string, string | number | boolean>> = {},
): Record<string, number[]> => {
  const total = bars.close.length;
  const source = transpile(code, overrides, true);
  const program = `${SHIMS}\n${source}\nnk_calculate(rates_total, 0, time, open, high, low, close, tick_volume, tick_volume, tick_volume);\n({ ${names.join(', ')} });`;
  return runInNewContext(program, {
    rates_total: total,
    time: bars.time,
    open: typed(bars.open),
    high: typed(bars.high),
    low: typed(bars.low),
    close: typed(bars.close),
    tick_volume: typed(bars.volume),
  });
};
