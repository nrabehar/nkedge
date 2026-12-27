import { expect, it } from 'vitest';

import {
  chartLink,
  fillMessage,
  joined,
  lengthText,
  levelText,
  priceText,
} from './wording';

it('fills the known placeholders of a message', () => {
  expect(
    fillMessage('{{symbol}} at {{ price }} {{unknown}}', {
      symbol: 'GOLD',
      price: '2650',
    }),
  ).toBe('GOLD at 2650 {{unknown}}');
});

it('writes prices without useless digits', () => {
  expect(priceText(1.08500001)).toBe('1.085');
  expect(priceText(2650)).toBe('2650');
  expect(priceText(97_123.456)).toBe('97123.46');
});

it('tells which way a level was crossed', () => {
  const condition = {
    kind: 'price',
    level: 1.1,
    direction: 'crossing',
    price: 'bid',
  } as const;
  expect(levelText(condition, 'down')).toBe('fell through 1.1');
  expect(levelText({ ...condition, direction: 'above' }, 'up')).toBe(
    'is above 1.1',
  );
});

it('writes lengths and lists in plain words', () => {
  expect(lengthText(60)).toBe('60 minutes');
  expect(lengthText(240)).toBe('4 hours');
  expect(joined(['a', 'b', 'c'], 2)).toBe('a, b and 1 more');
});

it('opens the chart on the market and interval of the alert', () => {
  expect(chartLink('id', 'H1')).toBe('/chart?market=id&interval=H1');
  expect(chartLink(null, 'H1')).toBeUndefined();
});
