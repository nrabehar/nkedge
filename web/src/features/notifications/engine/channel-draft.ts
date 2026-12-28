import type { ChannelInput, PushDevice } from '../api/channels-api'
import type { ChannelKind } from '../api/notifications-api'

export type ChannelDraft = {
	kind: ChannelKind | undefined
	name: string
	address: string
	url: string
	telegramCode: string
	device: PushDevice | undefined
}

export const EMPTY_CHANNEL: ChannelDraft = {
	kind: undefined,
	name: '',
	address: '',
	url: '',
	telegramCode: '',
	device: undefined,
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DISCORD =
	/^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+/

export type AddressError = 'email' | 'discord' | 'url'

export const addressError = (draft: ChannelDraft): AddressError | undefined => {
	if (draft.kind === 'email') return EMAIL.test(draft.address.trim()) ? undefined : 'email'
	if (draft.kind === 'discord') return DISCORD.test(draft.url.trim()) ? undefined : 'discord'
	if (draft.kind === 'webhook')
		return /^https?:\/\//.test(draft.url.trim()) && URL.canParse(draft.url.trim())
			? undefined
			: 'url'
	return undefined
}

export const inputOf = (draft: ChannelDraft): ChannelInput | undefined => {
	if (addressError(draft)) return undefined
	switch (draft.kind) {
		case 'push':
			return draft.device && { kind: 'push', ...draft.device }
		case 'telegram':
			return draft.telegramCode ? { kind: 'telegram', code: draft.telegramCode } : undefined
		case 'email':
			return { kind: 'email', address: draft.address.trim() }
		case 'discord':
		case 'webhook':
			return { kind: draft.kind, url: draft.url.trim() }
		default:
			return undefined
	}
}

export const isCode = (text: string): boolean => /^\d{6}$/.test(text.trim())
