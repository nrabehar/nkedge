import type { AlertCondition } from '#/alerts';

const PLACEHOLDER =
  /\{\{\s*(symbol|interval|time|level|text|price|name)\s*\}\}/g;

export type MessageValues = Partial<
  Record<
    'symbol' | 'interval' | 'time' | 'level' | 'text' | 'price' | 'name',
    string
  >
>;

export const fillMessage = (template: string, values: MessageValues): string =>
  template.replaceAll(
    PLACEHOLDER,
    (_match, key: keyof MessageValues) => values[key] ?? '',
  );

const digitsFor = (value: number): number => {
  const size = Math.abs(value);
  if (size >= 1000) return 2;
  if (size >= 20) return 3;
  return 5;
};

export const priceText = (value: number): string =>
  Number(value.toFixed(digitsFor(value))).toString();

export const percentText = (value: number): string =>
  `${Number(value.toFixed(2)).toString()}%`;

export const timeText = (at: number): string =>
  `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC`;

export const lengthText = (minutes: number): string => {
  if (minutes >= 2880 && minutes % 1440 === 0) {
    return `${(minutes / 1440).toString()} days`;
  }
  if (minutes >= 120 && minutes % 60 === 0) {
    return `${(minutes / 60).toString()} hours`;
  }
  return minutes === 1 ? '1 minute' : `${minutes.toString()} minutes`;
};

const LEVEL_TEXT: Record<
  Extract<AlertCondition, { kind: 'price' }>['direction'],
  string
> = {
  crossing: 'crossed',
  up: 'rose through',
  down: 'fell through',
  above: 'is above',
  below: 'is below',
};

export const levelText = (
  condition: Extract<AlertCondition, { kind: 'price' }>,
  direction: 'up' | 'down',
): string => {
  const verb =
    condition.direction === 'crossing'
      ? LEVEL_TEXT[direction]
      : LEVEL_TEXT[condition.direction];
  return `${verb} ${priceText(condition.level)}`;
};

export const chartLink = (
  instrumentId: string | null,
  resolution: string | null,
): string | undefined => {
  if (!instrumentId) return undefined;
  const query = new URLSearchParams({ market: instrumentId });
  if (resolution) query.set('interval', resolution);
  return `/chart?${query.toString()}`;
};

export const joined = (items: readonly string[], shown: number): string => {
  const rest = items.length - shown;
  const head = items.slice(0, shown).join(', ');
  return rest > 0 ? `${head} and ${rest.toString()} more` : head;
};
