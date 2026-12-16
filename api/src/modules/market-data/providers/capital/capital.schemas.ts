import { z } from 'zod';

export const capitalConfigSchema = z.object({
  apiKey: z.string().min(1),
  identifier: z.string().min(1),
  password: z.string().min(1),
  baseUrl: z.string().min(1).optional(),
});
export type CapitalConfig = z.infer<typeof capitalConfigSchema>;

const sidedPrice = z.object({
  bid: z.number(),
  ask: z.number().nullish(),
});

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

export const sessionBodySchema = z.object({
  streamingHost: z.string().min(1).optional(),
});

export const quoteMessageSchema = z.object({
  destination: z.literal('quote'),
  payload: z.object({
    epic: z.string(),
    bid: z.number(),
    ofr: z.number(),
    timestamp: z.number(),
  }),
});
