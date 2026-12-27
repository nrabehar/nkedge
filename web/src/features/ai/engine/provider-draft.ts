import {
	AI_KINDS,
	type AiKind,
	type AiLimits,
	type AiProvider,
	type ModelsLookup,
	type NewProvider,
} from '../api/ai-api'
import { PRESETS, presetOf } from './presets'

export type KeySource = 'paste' | 'saved'

export const LIMITS = [
	'requestsPerMinute',
	'requestsPerDay',
	'tokensPerMinute',
	'tokensPerDay',
] as const satisfies readonly (keyof AiLimits)[]

export type ProviderDraft = Record<(typeof LIMITS)[number], string> & {
	preset: string
	name: string
	kind: AiKind
	baseUrl: string
	model: string
	keySource: KeySource
	key: string
	secret: string
	account: string
}

export type DraftField = keyof ProviderDraft

export type DraftError =
	| 'name_required'
	| 'name_taken'
	| 'base_url_invalid'
	| 'model_required'
	| 'key_required'
	| 'secret_required'
	| 'limit_invalid'

export const emptyDraft = (keySource: KeySource): ProviderDraft => ({
	preset: '',
	name: '',
	kind: 'openai',
	baseUrl: '',
	model: '',
	keySource,
	key: '',
	secret: '',
	account: '',
	requestsPerMinute: '',
	requestsPerDay: '',
	tokensPerMinute: '',
	tokensPerDay: '',
})

export const draftOfProvider = (provider: AiProvider): ProviderDraft => {
	const kind = AI_KINDS.find((item) => item === provider.kind) ?? 'openai'
	const preset = PRESETS.find(
		(item) => item.id !== 'custom' && item.kind === kind && item.baseUrl === provider.baseUrl,
	)
	const draft = {
		...emptyDraft('saved'),
		preset: preset?.id ?? 'custom',
		name: provider.name,
		kind,
		baseUrl: provider.baseUrl ?? '',
		model: provider.model,
		secret: /^\{\{secret:(.+)\}\}$/.exec(provider.apiKey)?.[1] ?? '',
		account: provider.account,
	}
	for (const limit of LIMITS) draft[limit] = String(provider.limits[limit] ?? '')
	return draft
}

export const applyPreset = (draft: ProviderDraft, id: string): ProviderDraft => {
	const preset = presetOf(id)
	if (!preset) return draft
	return {
		...draft,
		preset: id,
		name: preset.id === 'custom' ? draft.name : preset.name,
		kind: preset.kind,
		baseUrl: preset.baseUrl ?? '',
		model: '',
		requestsPerMinute:
			preset.requestsPerMinute === null ? '' : String(preset.requestsPerMinute),
	}
}

export const usesBaseUrl = (draft: ProviderDraft): boolean =>
	draft.baseUrl !== '' || (draft.kind === 'openai' && presetOf(draft.preset)?.baseUrl !== null)

export const secretNameFor = (name: string): string =>
	`ai-${
		name
			.trim()
			.toLowerCase()
			.replaceAll(/[^a-z0-9]+/g, '-')
			.replaceAll(/^-|-$/g, '') || 'provider'
	}`

const isHttpsUrl = (text: string): boolean => {
	try {
		return new URL(text).protocol === 'https:'
	} catch {
		return false
	}
}

const limitOf = (text: string): number | undefined | null => {
	if (text.trim() === '') return undefined
	const value = Number(text)
	return Number.isInteger(value) && value > 0 ? value : null
}

export const draftErrors = (
	draft: ProviderDraft,
	takenNames: readonly string[],
): Partial<Record<DraftField, DraftError>> => {
	const errors: Partial<Record<DraftField, DraftError>> = {}
	const name = draft.name.trim()
	if (name === '') errors.name = 'name_required'
	else if (takenNames.some((taken) => taken.toLowerCase() === name.toLowerCase()))
		errors.name = 'name_taken'
	if (usesBaseUrl(draft) && draft.baseUrl.trim() !== '' && !isHttpsUrl(draft.baseUrl.trim()))
		errors.baseUrl = 'base_url_invalid'
	if (usesBaseUrl(draft) && draft.preset === 'custom' && draft.baseUrl.trim() === '')
		errors.baseUrl = 'base_url_invalid'
	if (draft.model.trim() === '') errors.model = 'model_required'
	if (draft.keySource === 'paste' && draft.key.trim() === '') errors.key = 'key_required'
	if (draft.keySource === 'saved' && draft.secret === '') errors.secret = 'secret_required'
	for (const limit of LIMITS) if (limitOf(draft[limit]) === null) errors[limit] = 'limit_invalid'
	return errors
}

export const keyReference = (draft: ProviderDraft): string =>
	`{{secret:${draft.keySource === 'paste' ? secretNameFor(draft.name) : draft.secret}}}`

export const lookupKey = (draft: ProviderDraft): string =>
	draft.keySource === 'paste' ? draft.key.trim() : draft.secret && `{{secret:${draft.secret}}}`

const addressOf = (draft: ProviderDraft): string | null =>
	usesBaseUrl(draft) && draft.baseUrl.trim() !== '' ? draft.baseUrl.trim() : null

export const modelsLookup = (draft: ProviderDraft): ModelsLookup | undefined => {
	const apiKey = lookupKey(draft)
	return apiKey === '' ? undefined : { kind: draft.kind, baseUrl: addressOf(draft), apiKey }
}

export const connectionOf = (draft: ProviderDraft): string =>
	JSON.stringify([modelsLookup(draft), draft.model.trim()])

export const providerBody = (draft: ProviderDraft): NewProvider => {
	const limits: AiLimits = {}
	for (const limit of LIMITS) {
		const value = limitOf(draft[limit])
		if (typeof value === 'number') limits[limit] = value
	}
	const name = draft.name.trim()
	return {
		name,
		kind: draft.kind,
		baseUrl: addressOf(draft),
		model: draft.model.trim(),
		apiKey: keyReference(draft),
		account: draft.account.trim() || name,
		limits,
	}
}
