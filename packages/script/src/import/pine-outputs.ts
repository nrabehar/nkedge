import {
  LINE_STYLE_NAMES,
  PLACE_NAMES,
  PLOT_STYLES,
  SHAPE_NAMES,
  SIZE_NAMES,
} from './pine-names';
import { argument, properties, tail, type PineHost } from './pine-host';
import type { PineArgument, PineExpression } from './pine-syntax';

const titled = (host: PineHost, title: PineExpression | undefined): string =>
  title ? ` as ${host.emit(title)}` : '';

const mapped = (
  table: Readonly<Record<string, string>>,
  expression: PineExpression | undefined,
): string | undefined => {
  if (!expression) return undefined;
  const found = table[tail(expression).toLowerCase()];
  return found === undefined ? undefined : JSON.stringify(found);
};

const colorOf = (
  host: PineHost,
  expression: PineExpression | undefined,
): string | undefined => (expression ? host.emit(expression) : undefined);

const plot = (host: PineHost, args: PineArgument[], handle?: string): void => {
  const series = argument(args, 'series', 0);
  if (!series) return;
  const text = host.emit(series);
  const style = argument(args, 'style', 4);
  const width = argument(args, 'linewidth', 3);
  const offset = argument(args, 'offset', 7);
  if (handle) host.plots.set(handle, text);
  if (tail(argument(args, 'display', 99)) === 'none') return;
  host.lines.push(
    `show ${text}${titled(host, argument(args, 'title', 1))}${properties([
      ['color', colorOf(host, argument(args, 'color', 2))],
      ['width', width ? host.emit(width) : undefined],
      ['style', mapped(PLOT_STYLES, style)],
      ['offset', offset ? host.emit(offset) : undefined],
    ])}`,
  );
};

const hline = (host: PineHost, args: PineArgument[], handle?: string): void => {
  const price = argument(args, 'price', 0);
  if (!price) return;
  const text = host.emit(price);
  if (handle) host.plots.set(handle, text);
  const width = argument(args, 'linewidth', 4);
  host.lines.push(
    `level ${text}${titled(host, argument(args, 'title', 1))}${properties([
      ['color', colorOf(host, argument(args, 'color', 2))],
      ['style', mapped(LINE_STYLE_NAMES, argument(args, 'linestyle', 3))],
      ['width', width ? host.emit(width) : undefined],
    ])}`,
  );
};

const fill = (host: PineHost, args: PineArgument[]): void => {
  const first = argument(args, 'plot1', 0);
  const second = argument(args, 'plot2', 1);
  const resolve = (expression: PineExpression | undefined) =>
    expression?.form === 'name'
      ? (host.plots.get(expression.name) ?? host.emit(expression))
      : expression
        ? host.emit(expression)
        : undefined;
  const from = resolve(first);
  const to = resolve(second);
  if (!from || !to) {
    host.warn('fill needs two plots');
    return;
  }
  host.lines.push(
    `fill ${from} to ${to}${properties([['color', colorOf(host, argument(args, 'color', 2))]])}`,
  );
};

const isUnset = (side: PineExpression): boolean =>
  side.form === 'name' && side.name === 'na';

const gated = (
  host: PineHost,
  keyword: 'shade' | 'paintbar',
  args: PineArgument[],
): void => {
  const color = argument(args, 'color', 0);
  if (!color) return;
  if (color.form === 'ternary') {
    if (isUnset(color.no)) {
      host.lines.push(
        `${keyword} when ${host.emit(color.test)}${properties([['color', host.emit(color.yes)]])}`,
      );
      return;
    }
    if (isUnset(color.yes)) {
      host.lines.push(
        `${keyword} when !(${host.emit(color.test)})${properties([['color', host.emit(color.no)]])}`,
      );
      return;
    }
  }
  host.lines.push(
    `${keyword} when true${properties([['color', host.emit(color)]])}`,
  );
};

const shape = (host: PineHost, args: PineArgument[], character: boolean) => {
  const series = argument(args, 'series', 0);
  if (!series) return;
  const text = argument(args, 'text', 6);
  const char = character ? argument(args, 'char', 2) : undefined;
  const size = argument(args, 'size', 9);
  host.lines.push(
    `mark when ${host.emit(series)}${titled(host, argument(args, 'title', 1))}${properties(
      [
        [
          'shape',
          character
            ? '"circle"'
            : (mapped(SHAPE_NAMES, argument(args, 'style', 2)) ?? '"circle"'),
        ],
        [
          'place',
          mapped(PLACE_NAMES, argument(args, 'location', 3)) ?? '"above"',
        ],
        ['color', colorOf(host, argument(args, 'color', 4))],
        ['text', text ? host.emit(text) : char ? host.emit(char) : undefined],
        ['textColor', colorOf(host, argument(args, 'textcolor', 7))],
        ['size', size ? mapped(SIZE_NAMES, size) : undefined],
      ],
    )}`,
  );
};

const alert = (host: PineHost, args: PineArgument[]): void => {
  const condition = argument(args, 'condition', 0);
  if (!condition) return;
  const title = argument(args, 'title', 1);
  const text = argument(args, 'message', 2) ?? title;
  host.lines.push(
    `alert when ${host.emit(condition)} as ${text ? host.emit(text) : '"Alert"'}`,
  );
};

const message = (host: PineHost, args: PineArgument[]): void => {
  const text = argument(args, 'message', 0);
  if (!text) return;
  host.lines.push(`alert when ${host.condition()} as ${host.emit(text)}`);
};

const candle = (host: PineHost, args: PineArgument[], bars: boolean): void => {
  const prices = [0, 1, 2, 3].map((position) =>
    argument(args, ['open', 'high', 'low', 'close'][position] ?? '', position),
  );
  if (prices.some((price) => !price)) {
    host.warn('plotcandle needs open, high, low and close');
    return;
  }
  const list = prices
    .map((price) => (price ? host.emit(price) : 'none'))
    .join(', ');
  const wick = bars ? undefined : colorOf(host, argument(args, 'wickcolor', 6));
  const border = bars
    ? undefined
    : colorOf(host, argument(args, 'bordercolor', 7));
  host.lines.push(
    `candle (${list})${titled(host, argument(args, 'title', 4))}${properties([
      ['color', colorOf(host, argument(args, 'color', 5))],
      ['wick', wick],
      ['border', border],
      ['style', bars ? '"bars"' : undefined],
    ])}`,
  );
};

const arrows = (host: PineHost, args: PineArgument[]): void => {
  const series = argument(args, 'series', 0);
  if (!series) return;
  const value = host.emit(series);
  const up = colorOf(host, argument(args, 'colorup', 2));
  const down = colorOf(host, argument(args, 'colordown', 3));
  host.lines.push(
    `mark when ${value} > 0${properties([
      ['shape', '"arrowUp"'],
      ['place', '"below"'],
      ['color', up],
    ])}`,
    `mark when ${value} < 0${properties([
      ['shape', '"arrowDown"'],
      ['place', '"above"'],
      ['color', down],
    ])}`,
  );
};

export const outputCall = (
  host: PineHost,
  name: string,
  args: PineArgument[],
  handle?: string,
): boolean => {
  switch (name) {
    case 'plot':
      plot(host, args, handle);
      return true;
    case 'hline':
      hline(host, args, handle);
      return true;
    case 'fill':
      fill(host, args);
      return true;
    case 'bgcolor':
      gated(host, 'shade', args);
      return true;
    case 'barcolor':
      gated(host, 'paintbar', args);
      return true;
    case 'plotshape':
      shape(host, args, false);
      return true;
    case 'plotchar':
      shape(host, args, true);
      return true;
    case 'plotcandle':
      candle(host, args, false);
      return true;
    case 'plotbar':
      candle(host, args, true);
      return true;
    case 'plotarrow':
      arrows(host, args);
      return true;
    case 'alertcondition':
      alert(host, args);
      return true;
    case 'alert':
      message(host, args);
      return true;
    default:
      return false;
  }
};
