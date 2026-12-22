import { z } from 'zod';

const LIBRARY_KINDS = ['indicator', 'tool', 'strategy', 'library'] as const;
const MAX_SOURCE = 200_000;

export const kindSchema = z.enum(LIBRARY_KINDS);
const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase words separated by dashes');
const textSchema = z.string().trim().min(1).max(120);

const seedSchema = z.record(
  z.string().min(1),
  z.object({ bars: z.number().finite(), price: z.number().finite() }),
);

const entryFields = {
  kind: kindSchema,
  slug: slugSchema,
  category: slugSchema,
  name: textSchema,
  source: z.string().trim().min(1).max(MAX_SOURCE),
  icon: z.string().trim().min(1).max(60).nullable().default(null),
  seed: seedSchema.nullable().default(null),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
  enabled: z.boolean().default(true),
};

export const createEntrySchema = z.object(entryFields);
export type CreateEntry = z.infer<typeof createEntrySchema>;

export const updateEntrySchema = z
  .object({
    category: slugSchema.optional(),
    name: textSchema.optional(),
    source: entryFields.source.optional(),
    icon: z.string().trim().min(1).max(60).nullable().optional(),
    seed: seedSchema.nullable().optional(),
    sortOrder: z.number().int().min(0).max(100_000).optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateEntry = z.infer<typeof updateEntrySchema>;

export const importEntriesSchema = z.object({
  entries: z.array(createEntrySchema).min(1).max(500),
});
export type ImportEntries = z.infer<typeof importEntriesSchema>;

export const listQuerySchema = z.object({ kind: kindSchema.optional() });
export type ListQuery = z.infer<typeof listQuerySchema>;

export const idSchema = z.uuid();
