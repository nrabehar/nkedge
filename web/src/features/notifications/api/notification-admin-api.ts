import { z } from 'zod'

import { http } from '$api/http-client'

const settingsSchema = z.object({
	maxAlertsPerPerson: z.number(),
	maxChannelsPerPerson: z.number(),
	keepNotificationsDays: z.number(),
	pauseAfterFires: z.number(),
	pauseWindowMinutes: z.number(),
	sendAttempts: z.number(),
	firstRetrySeconds: z.number(),
	sendTimeoutSeconds: z.number(),
	tooLateMinutes: z.number(),
	pauseChannelAfterFailures: z.number(),
	testsPerHour: z.number(),
	scriptBars: z.number(),
	scriptEverySeconds: z.number(),
	scriptTimeoutSeconds: z.number(),
	internalHosts: z.array(z.string()),
})
export type NotificationSettings = z.infer<typeof settingsSchema>
export type SettingNumber = Exclude<keyof NotificationSettings, 'internalHosts'>

export const MAIL_SECURITY = ['starttls', 'tls', 'none'] as const
export type MailSecurity = (typeof MAIL_SECURITY)[number]

const mailServerSchema = z.object({
	host: z.string(),
	port: z.number(),
	security: z.enum(MAIL_SECURITY),
	user: z.string(),
	from: z.string(),
})
export type MailServer = z.infer<typeof mailServerSchema>

const sendersSchema = z.object({
	email: mailServerSchema.extend({ testedAt: z.string() }).nullable(),
	telegram: z
		.object({ username: z.string(), apiUrl: z.string(), testedAt: z.string() })
		.nullable(),
})
export type Senders = z.infer<typeof sendersSchema>

export type MailInput = MailServer & { password?: string | undefined; sendTo: string }
export type BotInput = { token?: string | undefined; apiUrl?: string | undefined }

const none = { schema: z.unknown() }
const root = '/v1/notification-admin'

export const notificationAdminApi = {
	settings: () => http.get(`${root}/settings`, { schema: settingsSchema }),
	saveSettings: (patch: Partial<NotificationSettings>) =>
		http.patch(`${root}/settings`, { schema: settingsSchema, body: patch }),
	senders: () => http.get(`${root}/senders`, { schema: sendersSchema }),
	testMail: (input: MailInput) =>
		http.post(`${root}/senders/email/test`, {
			schema: z.object({ proof: z.string() }),
			body: input,
		}),
	saveMail: (body: { input: MailInput; proof: string; code: string }) =>
		http.put(`${root}/senders/email`, { ...none, body }),
	testBot: (input: BotInput) =>
		http.post(`${root}/senders/telegram/test`, {
			schema: z.object({ proof: z.string(), username: z.string() }),
			body: input,
		}),
	saveBot: (body: { input: BotInput; username: string; proof: string }) =>
		http.put(`${root}/senders/telegram`, { ...none, body }),
	removeSender: (kind: 'email' | 'telegram') => http.delete(`${root}/senders/${kind}`, none),
}
