import { z } from 'zod';

import { resolutionSchema } from '#/market-data/market-data.types';

const name = z.string().trim().min(1);
const configSchema = z.record(z.string().min(1), z.string());

export const idParamSchema = z.uuid();

export const secretNameSchema = z
  .string()
  .regex(/^[A-Za-z0-9_.-]+$/, 'letters, digits, dot, dash and underscore only');

export const createSourceSchema = z.object({
  name,
  provider: z.string().trim().min(1),
  config: configSchema,
  enabled: z.boolean().default(true),
});
export type CreateSource = z.infer<typeof createSourceSchema>;

export const updateSourceSchema = z
  .object({
    name: name.optional(),
    config: configSchema.optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateSource = z.infer<typeof updateSourceSchema>;

export const remoteQuerySchema = z.object({
  q: z.string().trim().optional(),
});
export type RemoteQuery = z.infer<typeof remoteQuerySchema>;

export const symbolQuerySchema = z.object({ symbol: z.string().trim().min(1) });
export type SymbolQuery = z.infer<typeof symbolQuerySchema>;

export const registerInstrumentsSchema = z.object({
  symbols: z.array(z.string().trim().min(1)).min(1),
});
export type RegisterInstruments = z.infer<typeof registerInstrumentsSchema>;

export const secretValueSchema = z.object({
  value: z.string().min(1),
});
export type SecretValue = z.infer<typeof secretValueSchema>;

export const createTargetsSchema = z.object({
  instrumentIds: z.array(z.uuid()).min(1),
  resolutions: z.array(resolutionSchema).min(1),
  since: z.coerce.date().default(() => new Date(0)),
});
export type CreateTargets = z.infer<typeof createTargetsSchema>;

const targetPatch = z.object({
  enabled: z.boolean().optional(),
  since: z.coerce.date().optional(),
});

const hasField = (value: object) => Object.keys(value).length > 0;

export const updateTargetSchema = targetPatch.refine(hasField, {
  message: 'at least one field is required',
});
export type UpdateTarget = z.infer<typeof updateTargetSchema>;

export const updateTargetsSchema = z.object({
  ids: z.array(z.uuid()).min(1),
  patch: targetPatch.refine(hasField, {
    message: 'at least one field is required',
  }),
});
export type UpdateTargets = z.infer<typeof updateTargetsSchema>;

export const MIN_BUDGET_BYTES = 1_000_000;
export const MAX_BUDGET_BYTES = 10_000_000_000_000;

export const budgetsSchema = z.object({
  instrumentIds: z.array(z.uuid()).min(1),
  maxBytes: z
    .number()
    .int()
    .min(MIN_BUDGET_BYTES)
    .max(MAX_BUDGET_BYTES)
    .nullable(),
});
export type Budgets = z.infer<typeof budgetsSchema>;

const MAX_SIGNAL_BARS = 500;

export const signalsQuerySchema = z.object({
  bars: z.coerce.number().int().min(2).max(MAX_SIGNAL_BARS).default(48),
});
export type SignalsQuery = z.infer<typeof signalsQuerySchema>;
