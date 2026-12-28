import { describe, expect, it } from 'vitest';

import { withoutRepeats } from './news-items';

const item = (id: number, title: string, day: number) => ({
  id,
  title,
  subject: 'JPY',
  publishedAt: new Date(Date.UTC(2026, 11, day)),
});

describe('withoutRepeats', () => {
  it('keeps the first of the same text on the same day, in order', () => {
    const items = [
      item(1, 'Rate decision', 25),
      item(2, 'Rate  Decision.', 25),
      item(3, 'Other', 24),
      item(4, 'Rate decision', 23),
    ];
    expect(withoutRepeats(items).map(({ id }) => id)).toEqual([1, 3, 4]);
  });
});
