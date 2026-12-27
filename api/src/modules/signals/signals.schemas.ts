import { z } from 'zod';

import { resolutionSchema } from '#/market-data';
import {
  fundamentalPolicySchema,
  isEligibleResolution,
  modelParamsSchema,
  SIGNAL_STATES,
} from '#/signal-engine';

export const idParamSchema = z.uuid();

export const signalKindSchema = z.enum(['published', 'practice']);
export type SignalKind = z.infer<typeof signalKindSchema>;

export const recordQuerySchema = z.object({
  kind: signalKindSchema.default('published'),
});
export type RecordQuery = z.infer<typeof recordQuerySchema>;

export const signalListQuerySchema = z.object({
  kind: signalKindSchema.default('published'),
  model: z.uuid().optional(),
  state: z.enum(SIGNAL_STATES).optional(),
  instrument: z.uuid().optional(),
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
export type SignalListQuery = z.infer<typeof signalListQuerySchema>;

const modelResolutions = z
  .array(
    resolutionSchema.refine(isEligibleResolution, {
      message: 'only minute and hour resolutions are traded',
    }),
  )
  .max(20);

export const createModelSchema = z.object({
  entryId: z.uuid(),
  name: z.string().trim().min(1).max(100),
  params: modelParamsSchema.default({}),
  resolutions: modelResolutions.default([]),
  enabled: z.boolean().default(true),
  fundamentals: fundamentalPolicySchema.default(
    fundamentalPolicySchema.parse({}),
  ),
});
export type CreateModel = z.infer<typeof createModelSchema>;

export const updateModelSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    params: modelParamsSchema.optional(),
    resolutions: modelResolutions.optional(),
    enabled: z.boolean().optional(),
    fundamentals: fundamentalPolicySchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateModel = z.infer<typeof updateModelSchema>;
