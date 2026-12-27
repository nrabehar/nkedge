import { z } from 'zod';

import { SERIES_KINDS } from '#/macro-sources';

export const idParamSchema = z.uuid();

const configSchema = z.record(z.string(), z.string().max(2000));
const subjectSchema = z.string().trim().min(2).max(12).toUpperCase();

export const createSourceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  connector: z.string().min(1).max(60),
  config: configSchema.default({}),
});
export type CreateSource = z.infer<typeof createSourceSchema>;

export const updateSourceSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    config: configSchema.optional(),
    pollSeconds: z.int().min(10).max(2_592_000).nullable().optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateSource = z.infer<typeof updateSourceSchema>;

export const createSeriesSchema = z.object({
  ref: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  subject: subjectSchema,
  kind: z.enum(SERIES_KINDS),
  unit: z.string().trim().min(1).max(40),
});
export type CreateSeries = z.infer<typeof createSeriesSchema>;

export const updateSeriesSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    subject: subjectSchema.optional(),
    kind: z.enum(SERIES_KINDS).optional(),
    unit: z.string().trim().min(1).max(40).optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateSeries = z.infer<typeof updateSeriesSchema>;

const subjectsSchema = z
  .string()
  .max(200)
  .transform((value) =>
    value
      .split(',')
      .map((part) => part.trim().toUpperCase())
      .filter((part) => part.length > 0),
  );

const searchSchema = z.string().trim().min(1).max(100);

const DAY_MS = 86_400_000;

export const eventsQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    subjects: subjectsSchema.optional(),
    minImportance: z.coerce.number().int().min(0).max(3).default(0),
    sourceId: z.uuid().optional(),
    search: searchSchema.optional(),
    limit: z.coerce.number().int().min(1).max(2000).default(500),
    order: z.enum(['asc', 'desc']).default('asc'),
  })
  .transform((query) => {
    const from = query.from ?? new Date(Date.now() - DAY_MS);
    const to = query.to ?? new Date(from.getTime() + 8 * DAY_MS);
    return { ...query, from, to };
  })
  .refine((query) => query.to > query.from, {
    message: 'to must be after from',
  });
export type EventsQuery = z.infer<typeof eventsQuerySchema>;

export const seriesQuerySchema = z.object({
  subjects: subjectsSchema.optional(),
  kind: z.enum(SERIES_KINDS).optional(),
  sourceId: z.uuid().optional(),
});
export type SeriesQuery = z.infer<typeof seriesQuerySchema>;

export const observationsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(1000),
});
export type ObservationsQuery = z.infer<typeof observationsQuerySchema>;

export const documentsQuerySchema = z.object({
  subjects: subjectsSchema.optional(),
  kind: z.string().max(40).optional(),
  before: z.coerce.date().optional(),
  sourceId: z.uuid().optional(),
  search: searchSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
export type DocumentsQuery = z.infer<typeof documentsQuerySchema>;

export const subjectParamSchema = z
  .string()
  .trim()
  .min(2)
  .max(12)
  .toUpperCase();

export const biasHistoryQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    limit: z.coerce.number().int().min(1).max(5000).default(1000),
  })
  .transform((query) => {
    const to = query.to ?? new Date();
    const from = query.from ?? new Date(to.getTime() - 30 * DAY_MS);
    return { ...query, from, to };
  });
export type BiasHistoryQuery = z.infer<typeof biasHistoryQuerySchema>;
