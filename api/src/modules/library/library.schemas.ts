import { z } from 'zod';

const SCRIPT_KINDS = ['indicator', 'tool', 'strategy', 'library'] as const;
const MAX_SOURCE = 200_000;

const scriptKindSchema = z.enum(SCRIPT_KINDS);
export type ScriptKind = z.infer<typeof scriptKindSchema>;

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase words separated by dashes');
const textSchema = z.string().trim().min(1).max(120);
const iconSchema = z.string().trim().min(1).max(60);
const orderSchema = z.number().int().min(0).max(100_000);

const labelsSchema = z.record(
  z
    .string()
    .regex(/^[a-z]{2}(?:-[A-Z]{2})?$/, 'a language code such as en or fr'),
  textSchema,
);

const seedSchema = z.record(
  z.string().min(1),
  z.object({ bars: z.number().finite(), price: z.number().finite() }),
);

const entryFields = {
  family: slugSchema,
  category: slugSchema,
  slug: slugSchema,
  name: textSchema,
  source: z.string().trim().min(1).max(MAX_SOURCE),
  icon: iconSchema.nullable().default(null),
  seed: seedSchema.nullable().default(null),
  sortOrder: orderSchema.default(0),
  enabled: z.boolean().default(true),
};

export const createEntrySchema = z.object(entryFields);
export type CreateEntry = z.infer<typeof createEntrySchema>;

export const updateEntrySchema = z
  .object({
    category: slugSchema.optional(),
    name: textSchema.optional(),
    source: entryFields.source.optional(),
    icon: iconSchema.nullable().optional(),
    seed: seedSchema.nullable().optional(),
    sortOrder: orderSchema.optional(),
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

export const listQuerySchema = z.object({ family: slugSchema.optional() });
export type ListQuery = z.infer<typeof listQuerySchema>;

export const createFamilySchema = z.object({
  slug: slugSchema,
  scriptKind: scriptKindSchema,
  name: textSchema,
  labels: labelsSchema.default({}),
  icon: iconSchema.nullable().default(null),
  sortOrder: orderSchema.default(0),
});
export type CreateFamily = z.infer<typeof createFamilySchema>;

export const updateFamilySchema = z
  .object({
    slug: slugSchema.optional(),
    name: textSchema.optional(),
    labels: labelsSchema.optional(),
    icon: iconSchema.nullable().optional(),
    sortOrder: orderSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateFamily = z.infer<typeof updateFamilySchema>;

export const createCategorySchema = z.object({
  family: slugSchema,
  slug: slugSchema,
  name: textSchema,
  labels: labelsSchema.default({}),
  icon: iconSchema.nullable().default(null),
  sortOrder: orderSchema.default(0),
});
export type CreateCategory = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
  .object({
    slug: slugSchema.optional(),
    name: textSchema.optional(),
    labels: labelsSchema.optional(),
    icon: iconSchema.nullable().optional(),
    sortOrder: orderSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateCategory = z.infer<typeof updateCategorySchema>;

export const categoryQuerySchema = z.object({ family: slugSchema.optional() });
export type CategoryQuery = z.infer<typeof categoryQuerySchema>;

export const idSchema = z.uuid();
