import { describe, expect, it } from 'vitest'

import {
	applyPreset,
	connectionOf,
	draftErrors,
	draftOfProvider,
	emptyDraft,
	lookupKey,
	providerBody,
	secretNameFor,
} from './provider-draft'

const groq = {
	...applyPreset(emptyDraft('paste'), 'groq'),
	model: 'openai/gpt-oss-120b',
	key: 'gsk_x',
}

describe('provider draft', () => {
	it('fills the format, address and pace from a preset', () => {
		expect(groq.name).toBe('Groq')
		expect(groq.baseUrl).toBe('https://api.groq.com/openai/v1')
		expect(groq.requestsPerMinute).toBe('30')
	})

	it('stores a pasted key under a secret named after the provider', () => {
		expect(secretNameFor(' My Groq! ')).toBe('ai-my-groq')
		expect(providerBody(groq)).toMatchObject({
			apiKey: '{{secret:ai-groq}}',
			account: 'Groq',
			limits: { requestsPerMinute: 30 },
		})
		expect(lookupKey(groq)).toBe('gsk_x')
	})

	it('uses a saved secret as is', () => {
		const saved = { ...groq, keySource: 'saved' as const, secret: 'groq-key' }
		expect(providerBody(saved).apiKey).toBe('{{secret:groq-key}}')
		expect(lookupKey(saved)).toBe('{{secret:groq-key}}')
	})

	it('explains every missing or invalid field', () => {
		const custom = applyPreset(emptyDraft('saved'), 'custom')
		expect(draftErrors({ ...custom, tokensPerDay: '1.5' }, [])).toEqual({
			name: 'name_required',
			baseUrl: 'base_url_invalid',
			model: 'model_required',
			secret: 'secret_required',
			tokensPerDay: 'limit_invalid',
		})
		expect(draftErrors(groq, ['groq']).name).toBe('name_taken')
		expect(draftErrors(groq, [])).toEqual({})
	})

	it('opens an existing provider and gives it back unchanged', () => {
		const body = {
			name: 'Fast one',
			kind: 'openai' as const,
			baseUrl: 'https://api.groq.com/openai/v1',
			model: 'openai/gpt-oss-120b',
			apiKey: '{{secret:groq-key}}',
			account: 'team',
			limits: { requestsPerMinute: 30, requestsPerDay: 1000, tokensPerMinute: 8000 },
		}
		const provider = {
			...body,
			id: '1',
			enabled: true,
			cooldownUntil: null,
			lastError: null,
			sharedAccount: false,
			usage: { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0 },
			live: {
				inFlight: 0,
				slots: 1,
				latencyMs: 0,
				reliability: 1,
				agreement: 1,
				headroom: 1,
			},
		}
		const draft = draftOfProvider(provider)
		expect(draft.preset).toBe('groq')
		expect(providerBody(draft)).toEqual(body)
		expect(draftErrors(draft, [])).toEqual({})
		const proxied = { ...provider, kind: 'gemini', baseUrl: 'https://proxy.example.com' }
		expect(providerBody(draftOfProvider(proxied)).baseUrl).toBe('https://proxy.example.com')
	})

	it('asks for a new test only when the connection changes', () => {
		const before = connectionOf(groq)
		expect(connectionOf({ ...groq, name: 'Other', tokensPerDay: '5' })).toBe(before)
		expect(connectionOf({ ...groq, model: 'x' })).not.toBe(before)
		expect(connectionOf({ ...groq, key: 'y' })).not.toBe(before)
	})

	it('drops the address for formats that have a fixed one', () => {
		const gemini = { ...applyPreset(emptyDraft('paste'), 'gemini'), model: 'm', key: 'k' }
		expect(providerBody(gemini).baseUrl).toBeNull()
	})
})
