import type { EmitContext } from './pine-emit';
import type { PineArgument, PineExpression } from './pine-syntax';

export interface PendingOrder {
  side: 'long' | 'short';
  id: string;
  when: string;
  properties: Map<string, string>;
}

export interface PineHost {
  context: EmitContext;
  lines: string[];
  orders: PendingOrder[];
  plots: Map<string, string>;
  header: string[];
  condition(): string;
  emit(expression: PineExpression): string;
  warn(message: string): void;
  withCondition(extra: PineExpression | undefined): string;
}

export const argument = (
  args: PineArgument[],
  name: string,
  position: number,
): PineExpression | undefined => {
  const named = args.find((item) => item.name === name);
  if (named) return named.value;
  const unnamed = args.filter((item) => item.name === undefined);
  return unnamed[position]?.value;
};

export const literalText = (
  expression: PineExpression | undefined,
): string | undefined =>
  expression?.form === 'string' ? expression.text : undefined;

export const tail = (expression: PineExpression | undefined): string => {
  if (expression?.form === 'member') return expression.property;
  if (expression?.form === 'name') return expression.name;
  return '';
};

export const properties = (items: [string, string | undefined][]): string => {
  const parts = items
    .filter((item): item is [string, string] => item[1] !== undefined)
    .map(([key, value]) => `${key}: ${value}`);
  return parts.length > 0 ? ` { ${parts.join(', ')} }` : '';
};
