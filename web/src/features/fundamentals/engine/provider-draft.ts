import { AI_KINDS, type NewProvider } from '../api/fundamentals-api'

export type ProviderDraft = {
	name: string
	kind: (typeof AI_KINDS)[number]
	baseUrl: string
	model: string
	apiKey: string
	account: string
	priority: string
	requestsPerMinute: string
	tokensPerDay: string
}

export const EMPTY_PROVIDER: ProviderDraft = {
	name: '',
	kind: 'openai',
	baseUrl: '',
	model: '',
	apiKey: '',
	account: '',
	priority: '100',
	requestsPerMinute: '',
	tokensPerDay: '',
}

export const kindOf = (value: string): ProviderDraft['kind'] =>
	AI_KINDS.find((kind) => kind === value) ?? 'openai'

const SECRET = /^\{\{secret:[\w.-]+\}\}$/

const optionalLimit = (text: string): number | undefined | null => {
	if (text.trim() === '') return undefined
	const value = Number(text)
	return Number.isInteger(value) && value > 0 ? value : null
}

export const providerBody = (draft: ProviderDraft): NewProvider | undefined => {
	const name = draft.name.trim()
	const model = draft.model.trim()
	const apiKey = draft.apiKey.trim()
	const priority = Number(draft.priority)
	const requestsPerMinute = optionalLimit(draft.requestsPerMinute)
	const tokensPerDay = optionalLimit(draft.tokensPerDay)
	if (name === '' || model === '' || !SECRET.test(apiKey)) return undefined
	if (!Number.isInteger(priority) || priority < 0 || priority > 1000) return undefined
	if (requestsPerMinute === null || tokensPerDay === null) return undefined
	const baseUrl =
		draft.kind === 'openai' && draft.baseUrl.trim() !== '' ? draft.baseUrl.trim() : null
	return {
		name,
		kind: draft.kind,
		baseUrl,
		model,
		apiKey,
		account: draft.account.trim() || name,
		priority,
		limits: {
			...(requestsPerMinute === undefined ? {} : { requestsPerMinute }),
			...(tokensPerDay === undefined ? {} : { tokensPerDay }),
		},
	}
}
