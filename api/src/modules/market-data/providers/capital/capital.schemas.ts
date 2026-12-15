import { z } from 'zod';

import { environmentSchema } from '#/market-data/market-data.types';

export const capitalConfigSchema = z.object({
  apiKey: z.string().min(1),
  identifier: z.string().min(1),
  password: z.string().min(1),
  environment: environmentSchema,
});
export type CapitalConfig = z.infer<typeof capitalConfigSchema>;

const sidedPrice = z.object({ bid: z.number(), ask: z.number() });

const utcTime = z.iso
  .datetime({ local: true })
  .transform((value) => new Date(`${value}Z`));

export const pricesResponseSchema = z.object({
  prices: z.array(
    z.object({
      snapshotTimeUTC: utcTime,
      openPrice: sidedPrice,
      highPrice: sidedPrice,
      lowPrice: sidedPrice,
      closePrice: sidedPrice,
      lastTradedVolume: z.number().optional(),
    }),
  ),
});

export const marketsResponseSchema = z.object({
  markets: z.array(
    z.object({
      epic: z.string(),
      instrumentName: z.string(),
      instrumentType: z.string(),
      marketStatus: z.string(),
    }),
  ),
});
