import { describe, expect, it } from 'vitest';

import { fingerprintOf } from './journal-intake.service';
import { createTradeSchema, importSchema } from './journal.schemas';

const imported = {
  symbol: 'EURUSD',
  side: 'long',
  size: 0.1,
  entryAt: '2026-01-02T10:00:00Z',
  entryPrice: 1.1,
};
const accountId = '01a2b8fb-f4a0-753f-9425-3157b23295c8';

describe('journal requests', () => {
  it('needs a market, known or typed', () => {
    const body = { accountId, side: 'long', size: 1, entryPrice: 10 };
    expect(createTradeSchema.safeParse(body).success).toBe(false);
    expect(
      createTradeSchema.safeParse({ ...body, symbol: 'AAPL' }).success,
    ).toBe(true);
  });

  it('refuses half an exit', () => {
    const trades = [{ ...imported, exitPrice: 1.2 }];
    expect(importSchema.safeParse({ accountId, trades }).success).toBe(false);
  });

  it('recognises the same trade without a ticket number', () => {
    const { trades } = importSchema.parse({
      accountId,
      trades: [imported, imported, { ...imported, size: 0.2 }],
    });
    const [a, b, c] = trades.map(fingerprintOf);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
