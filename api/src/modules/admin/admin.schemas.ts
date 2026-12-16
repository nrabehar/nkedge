import { z } from 'zod';

import {
  environmentSchema,
  providerTypeSchema,
  resolutionSchema,
} from '#/market-data/market-data.types';

const name = z.string().trim().min(1).max(60);
const configSchema = z.record(z.string().min(1).max(60), z.string().max(500));

export const idParamSchema = z.uuid();

export const secretNameSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_.-]{1,60}$/,
    'letters, digits, dot, dash and underscore only',
  );

export const createSourceSchema = z.object({
  name,
  provider: providerTypeSchema,
  environment: environmentSchema,
  config: configSchema,
  enabled: z.boolean().default(true),
});
export type CreateSource = z.infer<typeof createSourceSchema>;

export const updateSourceSchema = z
  .object({
    name: name.optional(),
    environment: environmentSchema.optional(),
    config: configSchema.optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateSource = z.infer<typeof updateSourceSchema>;

export const remoteQuerySchema = z.object({
  q: z.string().trim().max(64).optional(),
});
export type RemoteQuery = z.infer<typeof remoteQuerySchema>;

export const registerInstrumentsSchema = z.object({
  symbols: z.array(z.string().trim().min(1).max(64)).min(1).max(100),
});
export type RegisterInstruments = z.infer<typeof registerInstrumentsSchema>;

export const secretValueSchema = z.object({
  value: z.string().min(1).max(2000),
});
export type SecretValue = z.infer<typeof secretValueSchema>;

export const createTargetsSchema = z.object({
  instrumentIds: z.array(z.uuid()).min(1).max(100),
  resolutions: z.array(resolutionSchema).min(1).max(8),
  since: z.coerce.date(),
});
export type CreateTargets = z.infer<typeof createTargetsSchema>;

export const updateTargetSchema = z
  .object({
    enabled: z.boolean().optional(),
    since: z.coerce.date().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateTarget = z.infer<typeof updateTargetSchema>;
