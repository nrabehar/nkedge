import { z } from 'zod'

import { http } from '$api/http-client'

export const NOTIFICATION_TYPES = [
	'signal',
	'price',
	'indicator',
	'release',
	'bias',
	'scan',
	'data',
	'system',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const INBOX_PAGE = 30

export const notificationSchema = z.object({
	id: z.string(),
	type: z.enum(NOTIFICATION_TYPES).catch('system'),
	title: z.string(),
	body: z.string(),
	link: z.string().nullable(),
	urgent: z.boolean(),
	alertId: z.string().nullable(),
	createdAt: z.string(),
	readAt: z.string().nullable(),
})
export type Notification = z.infer<typeof notificationSchema>

const pageSchema = z.object({
	items: z.array(notificationSchema),
	unread: z.number(),
	next: z.string().nullable(),
})
export type InboxPage = z.infer<typeof pageSchema>

export type InboxQuery = {
	type?: NotificationType | undefined
	unread?: boolean | undefined
	alert?: string | undefined
	since?: string | undefined
	limit?: number | undefined
}

const quietSchema = z.object({
	enabled: z.boolean(),
	from: z.string(),
	to: z.string(),
	timezone: z.string(),
	after: z.enum(['summary', 'nothing']),
})
export type QuietHours = z.infer<typeof quietSchema>

const preferencesSchema = z.object({
	muted: z.partialRecord(z.enum(NOTIFICATION_TYPES), z.array(z.string())),
	quiet: quietSchema,
	sound: z.boolean(),
})
export type Preferences = z.infer<typeof preferencesSchema>

export const CHANNEL_KINDS = ['push', 'telegram', 'email', 'discord', 'webhook'] as const
export type ChannelKind = (typeof CHANNEL_KINDS)[number]

const deliverySchema = z.object({
	id: z.string(),
	notificationId: z.string(),
	title: z.string(),
	channelId: z.string(),
	channel: z.string(),
	kind: z.enum(CHANNEL_KINDS),
	status: z.enum(['pending', 'sending', 'sent', 'failed', 'skipped']),
	held: z.boolean(),
	attempts: z.number(),
	nextAt: z.string(),
	reason: z.string().nullable(),
	sentAt: z.string().nullable(),
	createdAt: z.string(),
})
export type Delivery = z.infer<typeof deliverySchema>

const none = { schema: z.unknown() }

export const notificationsApi = {
	page: (query: InboxQuery, before?: string) =>
		http.get('/v1/notifications', {
			schema: pageSchema,
			query: { limit: INBOX_PAGE, ...query, before },
		}),
	mark: (body: { ids?: readonly string[]; until?: string; read?: boolean }) =>
		http.post('/v1/notifications/read', { ...none, body }),
	remove: (id: string) => http.delete(`/v1/notifications/${id}`, none),
	clearRead: () => http.delete('/v1/notifications/read', none),
	preferences: () => http.get('/v1/notifications/preferences', { schema: preferencesSchema }),
	savePreferences: (patch: Partial<Preferences>) =>
		http.patch('/v1/notifications/preferences', { schema: preferencesSchema, body: patch }),
	deliveries: () => http.get('/v1/notifications/deliveries', { schema: z.array(deliverySchema) }),
}
