import { z } from 'zod';

export const oandaConfigSchema = z.object({
  token: z.string().min(1),
  accountId: z.string().min(1),
  baseUrl: z.string().min(1).optional(),
});
export type OandaConfig = z.infer<typeof oandaConfigSchema>;

const ohlc = z.object({
  o: z.string(),
  h: z.string(),
  l: z.string(),
  c: z.string(),
});

export const accountSummarySchema = z.object({
  account: z.object({ id: z.string() }),
});

export const instrumentsResponseSchema = z.object({
  instruments: z.array(
    z.object({
      name: z.string(),
      displayName: z.string(),
      type: z.string(),
    }),
  ),
});

export const candlesResponseSchema = z.object({
  candles: z.array(
    z.object({
      time: z.iso.datetime().transform((value) => new Date(value)),
      complete: z.boolean(),
      volume: z.number(),
      bid: ohlc,
      ask: ohlc,
    }),
  ),
});

export const priceMessageSchema = z.object({
  type: z.literal('PRICE'),
  instrument: z.string(),
  time: z.string(),
  bids: z.array(z.object({ price: z.string() })),
  asks: z.array(z.object({ price: z.string() })),
});
