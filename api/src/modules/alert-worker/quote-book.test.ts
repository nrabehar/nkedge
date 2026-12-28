import { expect, it } from 'vitest';

import { QuoteBook } from './quote-book';

it('keeps the extremes seen between two reads', () => {
  const book = new QuoteBook();
  book.add('a', { time: 1, bid: 10, ask: 12 });
  book.add('a', { time: 2, bid: 14, ask: 16 });
  book.add('a', { time: 3, bid: 11, ask: 13 });
  expect(book.drain().get('a')?.mid).toEqual({
    from: 1,
    to: 3,
    open: 11,
    high: 15,
    low: 11,
    close: 12,
  });
  expect(book.drain().size).toBe(0);
  expect(book.last('a', 'bid')).toEqual({ at: 3, price: 11 });
});

it('gives the last price of a finished minute', () => {
  const book = new QuoteBook();
  book.add('a', { time: 10_000, bid: 1, ask: 3 });
  book.add('a', { time: 59_000, bid: 5, ask: 7 });
  book.add('a', { time: 61_000, bid: 9, ask: 11 });
  expect(book.closeBefore('a', 'mid', 60_000)).toBe(6);
  expect(book.closeBefore('a', 'mid', 180_000)).toBeUndefined();
  expect(book.recent('a', 'bid', 60_000)).toHaveLength(1);
});

it('keeps the first price of a minute as its open', () => {
  const book = new QuoteBook();
  book.add('a', { time: 1000, bid: 10, ask: 11 });
  book.add('a', { time: 2000, bid: 12, ask: 13 });
  expect(book.recent('a', 'bid', 0)).toMatchObject([{ open: 10, close: 12 }]);
});
