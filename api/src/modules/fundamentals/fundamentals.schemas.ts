import { z } from 'zod';

export const fundamentalsQuerySchema = z.object({
  dataset: z.string().min(1).max(40),
  symbol: z.string().min(1).max(40),
});
export type FundamentalsQuery = z.infer<typeof fundamentalsQuerySchema>;
