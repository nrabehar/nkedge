import { z } from 'zod'

export const relationshipSchema = z.object({
	id: z.string(),
	objectType: z.string(),
	objectId: z.string(),
	relation: z.string(),
	subjectType: z.string(),
	subjectId: z.string(),
	subjectRelation: z.string(),
	expiresAt: z.coerce.date().nullable(),
	createdById: z.string().nullable(),
	createdAt: z.coerce.date(),
})

export const labelledRelationshipSchema = relationshipSchema.extend({
	objectLabel: z.string().nullable(),
	subjectLabel: z.string().nullable(),
	canRevoke: z.boolean(),
})
export type LabelledRelationship = z.infer<typeof labelledRelationshipSchema>

export const auditEventSchema = z.object({
	id: z.string(),
	at: z.coerce.date(),
	actorType: z.string(),
	actorId: z.string().nullable(),
	action: z.string(),
	outcome: z.string(),
	targetType: z.string().nullable(),
	targetId: z.string().nullable(),
	sessionId: z.string().nullable(),
	ip: z.string().nullable(),
	userAgent: z.string().nullable(),
	requestId: z.string().nullable(),
	details: z.record(z.string(), z.unknown()),
	actorLabel: z.string().nullish(),
	targetLabel: z.string().nullish(),
	subjectLabel: z.string().nullish(),
})
export type AuditEvent = z.infer<typeof auditEventSchema>

export const apiTokenSchema = z.object({
	id: z.string(),
	name: z.string(),
	prefix: z.string(),
	scopes: z.array(z.string()),
	expiresAt: z.coerce.date().nullable(),
	lastUsedAt: z.coerce.date().nullable(),
	lastUsedIp: z.string().nullish(),
	revokedAt: z.coerce.date().nullable(),
	createdAt: z.coerce.date(),
})
export type ApiToken = z.infer<typeof apiTokenSchema>

export const createdTokenSchema = z.object({ token: z.string(), view: apiTokenSchema })
export type CreatedToken = z.infer<typeof createdTokenSchema>

export const modelSchema = z.object({
	platformId: z.string(),
	definitions: z.array(
		z.object({
			name: z.string(),
			relations: z.array(
				z.object({
					name: z.string(),
					subjects: z.array(z.string()),
					derived: z.boolean(),
					grantedBy: z.string().nullable(),
				}),
			),
			permissions: z.array(z.string()),
		}),
	),
})
export type AccessModel = z.infer<typeof modelSchema>

export const tokenInputSchema = z.object({
	name: z.string(),
	scopes: z.array(z.string()),
	expiresAt: z.date().nullable(),
})
export type TokenInput = z.infer<typeof tokenInputSchema>
