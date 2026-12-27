import { describe, expect, it } from 'vitest'

import { EMPTY_PROVIDER, kindOf, providerBody } from './provider-draft'

const filled = {
	...EMPTY_PROVIDER,
	name: 'Groq',
	model: 'llama-3.3-70b-versatile',
	baseUrl: 'https://api.groq.com/openai/v1',
	apiKey: '{{secret:groq-key}}',
	requestsPerMinute: '30',
}

describe('provider draft', () => {
	it('builds a provider body with the account defaulting to the name', () => {
		expect(providerBody(filled)).toEqual({
			name: 'Groq',
			kind: 'openai',
			baseUrl: 'https://api.groq.com/openai/v1',
			model: 'llama-3.3-70b-versatile',
			apiKey: '{{secret:groq-key}}',
			account: 'Groq',
			priority: 100,
			limits: { requestsPerMinute: 30 },
		})
	})

	it('drops the base URL for formats that do not use one', () => {
		expect(providerBody({ ...filled, kind: 'gemini' })?.baseUrl).toBeNull()
	})

	it('refuses raw keys, blank models and bad limits', () => {
		expect(providerBody({ ...filled, apiKey: 'sk-raw' })).toBeUndefined()
		expect(providerBody({ ...filled, model: ' ' })).toBeUndefined()
		expect(providerBody({ ...filled, tokensPerDay: '-5' })).toBeUndefined()
		expect(providerBody({ ...filled, priority: '5000' })).toBeUndefined()
	})

	it('falls back to the OpenAI format for unknown kinds', () => {
		expect(kindOf('anthropic')).toBe('anthropic')
		expect(kindOf('other')).toBe('openai')
	})
})
