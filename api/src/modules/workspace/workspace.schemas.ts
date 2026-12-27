import { z } from 'zod';

export const documentKeySchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);

export const accountQuerySchema = z.object({
  account: z.string().max(80).optional(),
});
export type AccountQuery = z.infer<typeof accountQuerySchema>;

export const revisionSchema = z.coerce.number().int().positive();

const device = z.string().trim().min(1).max(80).nullable().default(null);

export const saveDocumentSchema = z.strictObject({
  baseRevision: z.int().min(0),
  value: z.json().refine((value) => value !== null),
  device,
});
export type SaveDocument = z.infer<typeof saveDocumentSchema>;

export const restoreSchema = z.strictObject({ device });
export type Restore = z.infer<typeof restoreSchema>;
