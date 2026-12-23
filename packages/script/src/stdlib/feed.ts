import { MISSING } from '../runtime/value';
import { NUMBER, TEXT } from '../semantic/types';
import type { CallContext, Impl } from '../runtime/context';
import type { Value } from '../runtime/value';
import { required, type FunctionSpec } from './spec';

export const SHAPE_PREFIX = 'shape:';
export const FUNDAMENTAL_PREFIX = 'fundamental:';

const reader =
  (
    key: (args: readonly Value[], context: CallContext) => string | undefined,
  ): (() => Impl) =>
  () => {
    let next = 0;
    let held = MISSING;
    return (args: readonly Value[], context: CallContext) => {
      const address = key(args, context);
      const field = args[1];
      if (address === undefined || typeof field !== 'string') return MISSING;
      context.runtime.wantFeed(address);
      const rows = context.runtime.feeds[address];
      const time = context.runtime.candles[context.bar]?.time ?? 0;
      if (!rows) return MISSING;
      if (next > 0 && (rows[next - 1]?.time ?? 0) > time) {
        next = 0;
        held = MISSING;
      }
      while (next < rows.length && (rows[next]?.time ?? Infinity) <= time) {
        held = rows[next]?.values[field] ?? held;
        next += 1;
      }
      return held;
    };
  };

export const feedFunctions: readonly FunctionSpec[] = [
  {
    name: 'shaped',
    category: 'data',
    summary:
      'Value of a field (open, high, low, close, volume) of the chart drawn in another shape (heikin, renko, linebreak, range, kagi, pointfigure), taken from the latest shaped bar that is not after the bar',
    params: [
      required('shape', TEXT, 'const'),
      required('field', TEXT, 'const'),
    ],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: reader((args) =>
      typeof args[0] === 'string' ? `${SHAPE_PREFIX}${args[0]}` : undefined,
    ),
  },
  {
    name: 'feed',
    category: 'data',
    summary:
      'Value of a field of an online data series at the bar time: the latest row of the JSON list at the address that is not after the bar. The address is https and the rows carry a time and the field',
    params: [required('url', TEXT, 'const'), required('field', TEXT, 'const')],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: reader((args) =>
      typeof args[0] === 'string' ? args[0] : undefined,
    ),
  },
  {
    name: 'financial',
    category: 'data',
    summary:
      'Value of a field of a financial dataset of the chart symbol (earnings, dividends, splits, financial statements) at the bar time: the latest report that is not after the bar. The datasets come from the server',
    params: [
      required('dataset', TEXT, 'const'),
      required('field', TEXT, 'const'),
    ],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: reader((args, context) =>
      typeof args[0] === 'string'
        ? `${FUNDAMENTAL_PREFIX}${args[0]}:${context.runtime.symbol.ticker}`
        : undefined,
    ),
  },
];
