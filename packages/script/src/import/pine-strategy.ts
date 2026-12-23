import { argument, literalText, tail, type PineHost } from './pine-host';
import type { PineArgument } from './pine-syntax';

const SIZING: Readonly<Record<string, string>> = {
  percent_of_equity: '"percent"',
  cash: '"cash"',
  fixed: '"units"',
};

const sideOf = (host: PineHost, args: PineArgument[], position: number) => {
  const direction = tail(argument(args, 'direction', position));
  if (direction === 'long' || direction === 'short') return direction;
  host.warn('An order direction must be strategy.long or strategy.short');
  return undefined;
};

const entry = (host: PineHost, args: PineArgument[]): void => {
  const id = literalText(argument(args, 'id', 0)) ?? 'order';
  const side = sideOf(host, args, 1);
  if (!side) return;
  const properties = new Map<string, string>();
  const quantity = argument(args, 'qty', 2);
  if (quantity) properties.set('size', host.emit(quantity));
  const limit = argument(args, 'limit', 3);
  const stop = argument(args, 'stop', 4);
  if (limit && stop) {
    properties.set('trigger', host.emit(stop));
    properties.set('limit', host.emit(limit));
  } else if (limit) {
    properties.set('limit', host.emit(limit));
  } else if (stop) {
    properties.set('trigger', host.emit(stop));
  }
  const group = literalText(argument(args, 'oca_name', 5));
  if (group) properties.set('group', JSON.stringify(group));
  host.orders.push({
    side,
    id,
    when: host.withCondition(argument(args, 'when', 99)),
    properties,
  });
};

const exit = (host: PineHost, args: PineArgument[]): void => {
  const id = literalText(argument(args, 'id', 0)) ?? '';
  const from = literalText(argument(args, 'from_entry', 1)) ?? '';
  const matching = host.orders.filter(
    (order) => from === '' || order.id === from,
  );
  const stop = argument(args, 'stop', 5);
  const limit = argument(args, 'limit', 4);
  for (const name of ['profit', 'loss']) {
    if (argument(args, name, 99)) {
      host.warn(
        `strategy.exit: '${name}' is expressed in ticks, use stop and limit prices`,
      );
    }
  }
  const offset = argument(args, 'trail_offset', 99);
  const points = argument(args, 'trail_points', 99);
  const distance = offset ?? points;
  if (!stop && !limit && !distance) return;
  if (matching.length === 0) {
    host.warn(`strategy.exit refers to an unknown entry '${from}'`);
    return;
  }
  for (const order of matching) {
    if (stop) order.properties.set('stop', host.emit(stop));
    if (limit) order.properties.set('target', host.emit(limit));
    if (distance) {
      order.properties.set('trail', `(${host.emit(distance)}) * symbol.tick`);
    }
  }
  if (id === '') host.warn('strategy.exit without an id');
};

const close = (host: PineHost, args: PineArgument[], all: boolean): void => {
  const id = all ? '' : (literalText(argument(args, 'id', 0)) ?? '');
  const order = host.orders.find((item) => item.id === id);
  const side = order ? `${order.side} ` : '';
  host.lines.push(
    `exit ${side}when ${host.withCondition(argument(args, 'when', 99))}`,
  );
};

const cancel = (host: PineHost, args: PineArgument[], all: boolean): void => {
  const id = all ? '' : (literalText(argument(args, 'id', 0)) ?? '');
  const order = host.orders.find((item) => item.id === id);
  const side = order ? `${order.side} ` : '';
  host.lines.push(
    `cancel ${side}when ${host.withCondition(argument(args, 'when', 99))}`,
  );
};

export const strategyCall = (
  host: PineHost,
  name: string,
  args: PineArgument[],
): boolean => {
  switch (name) {
    case 'strategy.entry':
    case 'strategy.order':
      entry(host, args);
      return true;
    case 'strategy.exit':
      exit(host, args);
      return true;
    case 'strategy.close':
      close(host, args, false);
      return true;
    case 'strategy.close_all':
      close(host, args, true);
      return true;
    case 'strategy.cancel':
      cancel(host, args, false);
      return true;
    case 'strategy.cancel_all':
      cancel(host, args, true);
      return true;
    default:
      return false;
  }
};

export const sizingOf = (value: string): string | undefined => SIZING[value];
