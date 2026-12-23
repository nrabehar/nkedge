import { z } from 'zod';

const name = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[a-z_]+$/);
const objectId = z.string().trim().min(1).max(200);

export const idSchema = z.uuid();

export const relationshipSchema = z.strictObject({
  objectType: name,
  objectId,
  relation: name,
  subjectType: name,
  subjectId: objectId,
  subjectRelation: z.union([name, z.literal('')]).default(''),
  expiresAt: z.coerce.date().nullable().default(null),
});
export type RelationshipBody = z.infer<typeof relationshipSchema>;

export const relationshipQuerySchema = z.object({
  objectType: name.optional(),
  objectId: objectId.optional(),
  relation: name.optional(),
  subjectType: name.optional(),
  subjectId: objectId.optional(),
  includeExpired: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default(false),
});
export type RelationshipQuery = z.infer<typeof relationshipQuerySchema>;

export const checkSchema = z.strictObject({
  subjectType: name,
  subjectId: objectId,
  objectType: name,
  objectId,
  permission: name,
});
export type CheckBody = z.infer<typeof checkSchema>;

export const canSchema = z.strictObject({
  checks: z
    .array(z.strictObject({ objectType: name, objectId, permission: name }))
    .min(1)
    .max(200),
});
export type CanBody = z.infer<typeof canSchema>;

export const expandQuerySchema = z.object({
  objectType: name,
  objectId,
  permission: name,
});
export type ExpandQuery = z.infer<typeof expandQuerySchema>;

export const objectTypeSchema = name;

export const objectSearchSchema = z.object({
  q: z.string().trim().max(120).default(''),
});
export type ObjectSearch = z.infer<typeof objectSearchSchema>;

export const subjectParamsSchema = z.object({ type: name, id: objectId });

export const userQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});
export type UserQuery = z.infer<typeof userQuerySchema>;

export const suspendSchema = z.strictObject({
  reason: z.string().trim().max(300).default(''),
});
export type SuspendBody = z.infer<typeof suspendSchema>;

export const groupSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(''),
});
export type GroupBody = z.infer<typeof groupSchema>;
export const groupPatchSchema = groupSchema.partial().strict();
export type GroupPatch = z.infer<typeof groupPatchSchema>;

export const serviceAccountSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(''),
});
export type ServiceAccountBody = z.infer<typeof serviceAccountSchema>;
export const serviceAccountPatchSchema = serviceAccountSchema
  .extend({ disabled: z.boolean() })
  .partial()
  .strict();
export type ServiceAccountPatch = z.infer<typeof serviceAccountPatchSchema>;

export const auditQuerySchema = z.object({
  actorType: z.string().max(40).optional(),
  actorId: z.string().max(200).optional(),
  action: z.string().max(80).optional(),
  outcome: z.enum(['success', 'failure', 'denied']).optional(),
  targetType: z.string().max(60).optional(),
  targetId: z.string().max(200).optional(),
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;
