import { z } from 'zod'

import { http } from '$api/http-client'

import { CHANNEL_KINDS } from './notifications-api'

const channelSchema = z.object({
	id: z.string(),
	kind: z.enum(CHANNEL_KINDS),
	name: z.string(),
	destination: z.string(),
	enabled: z.boolean(),
	lastError: z.string().nullable(),
	lastOkAt: z.string().nullable(),
	createdAt: z.string(),
})
export type Channel = z.infer<typeof channelSchema>

const createdSchema = channelSchema.extend({ signingSecret: z.string().nullable() })
export type CreatedChannel = z.infer<typeof createdSchema>

const optionsSchema = z.object({
	pushKey: z.string(),
	telegramBot: z.string().nullable(),
	email: z.boolean(),
	maxChannels: z.number(),
})
export type ChannelOptions = z.infer<typeof optionsSchema>

const testSchema = z.object({
	proof: z.string(),
	needsCode: z.boolean(),
	destination: z.string(),
})
export type ChannelTest = z.infer<typeof testSchema>

const linkSchema = z.object({ code: z.string(), url: z.string(), bot: z.string() })
export type TelegramLink = z.infer<typeof linkSchema>

const chatSchema = z.object({
	chat: z.object({ id: z.string(), name: z.string() }).nullable(),
})

export type PushDevice = { endpoint: string; p256dh: string; auth: string }

export type ChannelInput =
	| ({ kind: 'push' } & PushDevice)
	| { kind: 'telegram'; code: string }
	| { kind: 'email'; address: string }
	| { kind: 'discord'; url: string }
	| { kind: 'webhook'; url: string }

export type NewChannel = {
	name: string
	input: ChannelInput
	proof: string
	code?: string | undefined
}

const none = { schema: z.unknown() }
const root = '/v1/notification-channels'

export const channelsApi = {
	list: () => http.get(root, { schema: z.array(channelSchema) }),
	options: () => http.get(`${root}/options`, { schema: optionsSchema }),
	test: (input: ChannelInput) =>
		http.post(`${root}/test`, { schema: testSchema, body: { input } }),
	create: (channel: NewChannel) => http.post(root, { schema: createdSchema, body: channel }),
	update: ({ id, ...patch }: { id: string; name?: string; enabled?: boolean }) =>
		http.patch(`${root}/${id}`, { schema: channelSchema, body: patch }),
	testSaved: (id: string) => http.post(`${root}/${id}/test`, none),
	signingSecret: (id: string) =>
		http.get(`${root}/${id}/signing-secret`, { schema: z.object({ secret: z.string() }) }),
	remove: (id: string) => http.delete(`${root}/${id}`, none),
	startTelegram: () => http.post(`${root}/telegram`, { schema: linkSchema }),
	telegramChat: (code: string) => http.get(`${root}/telegram/${code}`, { schema: chatSchema }),
}
