import { z } from 'zod';

import { environmentSchema } from '#/market-data/market-data.types';

export const oandaConfigSchema = z.object({
  token: z.string().min(1),
  accountId: z.string().min(1),
  environment: environmentSchema,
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
