import { z } from 'zod';

export const modelParamsSchema = z.record(
  z.string().min(1).max(100),
  z.union([z.number(), z.boolean(), z.string().max(1000), z.null()]),
);

export type ModelParams = z.infer<typeof modelParamsSchema>;

export const readModelParams = (stored: unknown): ModelParams => {
  const parsed = modelParamsSchema.safeParse(stored);
  return parsed.success ? parsed.data : {};
};
