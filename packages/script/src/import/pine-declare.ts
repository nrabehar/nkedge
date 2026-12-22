import {
  argument,
  literalText,
  properties,
  tail,
  type PineHost,
} from './pine-host';
import { sizingOf } from './pine-strategy';
import type { PineArgument, PineExpression } from './pine-syntax';

const COSMETIC = new Set([
  'format',
  'max_bars_back',
  'max_labels_count',
  'max_lines_count',
  'max_boxes_count',
  'explicit_plot_zorder',
  'scale',
  'currency',
  'behind_chart',
  'dynamic_requests',
  'timeframe',
  'timeframe_gaps',
  'margin_long',
  'margin_short',
  'commission_type',
  'close_entries_rule',
  'backtest_fill_limits_assumption',
  'use_bar_magnifier',
  'fill_orders_on_standard_ohlc',
  'precision_fallback',
]);

const INPUT_KINDS: Readonly<Record<string, string>> = {
  int: 'int',
  float: 'number',
  bool: 'bool',
  string: 'text',
  color: 'color',
  source: 'source',
  timeframe: 'text',
  session: 'session',
  symbol: 'text',
  price: 'number',
  time: 'number',
  text_area: 'text',
};

export const declareHeader = (
  host: PineHost,
  kind: string,
  args: PineArgument[],
): void => {
  const title = literalText(argument(args, 'title', 0)) ?? 'Imported script';
  if (kind === 'library') {
    host.header.push(`library ${JSON.stringify(title)}`);
    return;
  }
  const items: [string, string | undefined][] = [];
  const simple = (name: string, key: string, position?: number) => {
    const value = argument(args, name, position ?? 99);
    if (value) items.push([key, host.emit(value)]);
  };
  simple('overlay', 'overlay', 2);
  simple('precision', 'precision');
  const short = literalText(argument(args, 'shorttitle', 1));
  if (short) items.push(['short', JSON.stringify(short)]);
  if (kind === 'strategy') {
    simple('initial_capital', 'capital');
    simple('commission_value', 'commission');
    simple('slippage', 'slippage');
    simple('default_qty_value', 'size');
    simple('pyramiding', 'pyramiding');
    const sizing = sizingOf(tail(argument(args, 'default_qty_type', 99)));
    if (sizing) items.push(['sizing', sizing]);
  }
  for (const item of args) {
    if (item.name === undefined) continue;
    const known = [
      'title',
      'shorttitle',
      'overlay',
      'precision',
      'initial_capital',
      'commission_value',
      'slippage',
      'default_qty_value',
      'pyramiding',
      'default_qty_type',
    ];
    if (known.includes(item.name) || COSMETIC.has(item.name)) continue;
    host.warn(`The header option '${item.name}' is not supported`);
  }
  host.header.push(`${kind} ${JSON.stringify(title)}${properties(items)}`);
};

const inferKind = (value: PineExpression | undefined): string => {
  if (!value) return 'number';
  if (value.form === 'string') return 'text';
  if (value.form === 'color') return 'color';
  if (value.form === 'name') {
    if (value.name === 'true' || value.name === 'false') return 'bool';
    return 'source';
  }
  if (value.form === 'number') {
    return value.text.includes('.') ? 'number' : 'int';
  }
  if (value.form === 'member' || value.form === 'unary') {
    return value.form === 'unary' ? 'number' : 'color';
  }
  return 'number';
};

export const declareInput = (
  host: PineHost,
  name: string,
  callee: string,
  args: PineArgument[],
): string | undefined => {
  const suffix = callee.includes('.') ? callee.split('.')[1] : undefined;
  const value = argument(args, 'defval', 0);
  const kind =
    suffix === undefined
      ? inferKind(value)
      : (INPUT_KINDS[suffix] ?? inferKind(value));
  if (suffix === 'enum') {
    host.warn(`input.enum '${name}' is imported as a text input`);
  }
  const items: [string, string | undefined][] = [];
  const label = argument(args, 'title', 1);
  if (label) items.push(['label', host.emit(label)]);
  const map: [string, string][] = [
    ['minval', 'min'],
    ['maxval', 'max'],
    ['step', 'step'],
    ['group', 'group'],
    ['tooltip', 'tooltip'],
    ['inline', 'inline'],
  ];
  for (const [from, to] of map) {
    const found = argument(args, from, 99);
    if (found) items.push([to, host.emit(found)]);
  }
  const options = argument(args, 'options', 99);
  if (options?.form === 'array') {
    const texts = options.items.map((item) =>
      item.form === 'string' ? item.text : '',
    );
    items.push(['options', JSON.stringify(texts.join(','))]);
  }
  const fallback =
    kind === 'source' ? 'close' : kind === 'bool' ? 'false' : '0';
  const initial = value ? host.emit(value) : fallback;
  return `param ${name}: ${kind} = ${initial}${properties(items)}`;
};
