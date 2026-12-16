import { z } from 'zod';

export const quotesQuerySchema = z.object({
  instruments: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.uuid()).min(1)),
});
export type QuotesQuery = z.infer<typeof quotesQuerySchema>;

export interface LiveQuote {
  instrument: string;
  time: number;
  bid: number;
  ask: number;
}
