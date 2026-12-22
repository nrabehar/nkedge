import { MISSING } from '../runtime/value';
import { NUMBER, TEXT } from '../semantic/types';
import { required, type FunctionSpec } from './spec';

export const feedFunctions: readonly FunctionSpec[] = [
  {
    name: 'feed',
    category: 'data',
    summary:
      'Value of a field of an online data series at the bar time: the latest row of the JSON list at the address that is not after the bar. The address is https and the rows carry a time and the field',
    params: [required('url', TEXT, 'const'), required('field', TEXT, 'const')],
    returns: NUMBER,
    result: 'bar',
    stateful: true,
    create: () => {
      let next = 0;
      let held = MISSING;
      return (args, context) => {
        const url = args[0];
        const field = args[1];
        if (typeof url !== 'string' || typeof field !== 'string')
          return MISSING;
        context.runtime.wantFeed(url);
        const rows = context.runtime.feeds[url];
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
    },
  },
];
