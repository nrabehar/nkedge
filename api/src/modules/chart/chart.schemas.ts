import { z } from 'zod';

import { resolutionSchema } from '#/market-data/market-data.types';

const MAX_CANDLES = 20_000;
const DEFAULT_CANDLES = 5000;
const MAX_INSTRUMENTS = 200;
const DEFAULT_INSTRUMENTS = 50;

export const CHART_LIMITS = {
  candles: { max: MAX_CANDLES, default: DEFAULT_CANDLES },
  instruments: { max: MAX_INSTRUMENTS, default: DEFAULT_INSTRUMENTS },
} as const;

const timestamp = z.coerce.date();

const priceSideSchema = z.enum(['bid', 'ask', 'mid']);
export type PriceSide = z.infer<typeof priceSideSchema>;

export const candleQuerySchema = z
  .object({
    instrument: z.uuid(),
    resolution: resolutionSchema,
    price: priceSideSchema.default('bid'),
    from: timestamp.optional(),
    to: timestamp.optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_CANDLES)
      .default(DEFAULT_CANDLES),
  })
  .refine((query) => !query.from || !query.to || query.from < query.to, {
    message: 'from must be before to',
    path: ['from'],
  });

export type CandleQuery = z.infer<typeof candleQuerySchema>;

export const instrumentQuerySchema = z.object({
  q: z.string().trim().min(1).max(64).optional(),
  type: z.string().trim().min(1).max(32).optional(),
  source: z.uuid().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_INSTRUMENTS)
    .default(DEFAULT_INSTRUMENTS),
});

export type InstrumentQuery = z.infer<typeof instrumentQuerySchema>;
