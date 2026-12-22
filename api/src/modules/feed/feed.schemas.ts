import { z } from 'zod';

export const feedQuerySchema = z.object({
  url: z.url({ protocol: /^https$/ }).max(2000),
});
export type FeedQuery = z.infer<typeof feedQuerySchema>;
