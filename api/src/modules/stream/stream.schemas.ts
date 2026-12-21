import { z } from 'zod';

export const quotesQuerySchema = z.object({
  instruments: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.uuid()).min(1)),
});
export type QuotesQuery = z.infer<typeof quotesQuerySchema>;

const MAX_STEP_SECONDS = 366 * 86_400;

export const barsQuerySchema = z.object({
  instrument: z.uuid(),
  step: z.coerce.number().int().min(1).max(MAX_STEP_SECONDS),
  offset: z.coerce.number().int().min(0).max(MAX_STEP_SECONDS).default(0),
  price: z.enum(['bid', 'ask', 'mid']).default('bid'),
});
export type BarsQuery = z.infer<typeof barsQuerySchema>;

export const ticksQuerySchema = z.object({
  instrument: z.uuid(),
  count: z.coerce.number().int().min(1),
  price: z.enum(['bid', 'ask', 'mid']).default('bid'),
});
export type TicksQuery = z.infer<typeof ticksQuerySchema>;

export interface LiveQuote {
  instrument: string;
  time: number;
  bid: number;
  ask: number;
}
