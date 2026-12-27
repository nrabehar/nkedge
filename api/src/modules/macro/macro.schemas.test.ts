import { describe, expect, it } from 'vitest';

import { eventsQuerySchema, seriesQuerySchema } from './macro.schemas';

describe('eventsQuerySchema', () => {
  it('defaults to a window starting one day back and spanning eight days', () => {
    const before = Date.now();
    const query = eventsQuerySchema.parse({});
    expect(query.from.getTime()).toBeLessThanOrEqual(before - 86_400_000 + 50);
    expect(query.to.getTime() - query.from.getTime()).toBe(8 * 86_400_000);
    expect(query.minImportance).toBe(0);
    expect(query.order).toBe('asc');
  });

  it('accepts newest first and refuses other orders', () => {
    expect(eventsQuerySchema.parse({ order: 'desc' }).order).toBe('desc');
    expect(eventsQuerySchema.safeParse({ order: 'random' }).success).toBe(
      false,
    );
  });

  it('splits and upper-cases subjects', () => {
    const query = eventsQuerySchema.parse({ subjects: 'usd, eur,,' });
    expect(query.subjects).toEqual(['USD', 'EUR']);
  });

  it('rejects a window that ends before it starts', () => {
    const parsed = eventsQuerySchema.safeParse({
      from: '2026-12-10',
      to: '2026-12-01',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('seriesQuerySchema', () => {
  it('rejects an unknown series kind', () => {
    expect(seriesQuerySchema.safeParse({ kind: 'mood' }).success).toBe(false);
  });
});
