import { describe, expect, it } from 'vitest'

import type { AiProvider } from '../api/ai-api'
import { providerStatus } from './provider-status'

const provider = (patch: Partial<AiProvider>): AiProvider => ({
	id: 'p',
	name: 'P',
	kind: 'openai',
	baseUrl: null,
	model: 'm',
	apiKey: '{{secret:k}}',
	account: 'a',
	limits: {},
	enabled: true,
	cooldownUntil: null,
	lastError: null,
	sharedAccount: false,
	usage: { calls: 3, failures: 0, inputTokens: 0, outputTokens: 0 },
	live: { inFlight: 0, slots: 4, latencyMs: 900, reliability: 1, agreement: 1, headroom: 1 },
	...patch,
})

describe('provider status', () => {
	const now = Date.parse('2026-12-27T12:00:00Z')

	it('reads off, cooling, failing, unused and ready', () => {
		expect(providerStatus(provider({ enabled: false }), now)).toBe('off')
		expect(providerStatus(provider({ cooldownUntil: '2026-12-27T12:01:00Z' }), now)).toBe(
			'cooling',
		)
		expect(providerStatus(provider({ lastError: 'HTTP 401' }), now)).toBe('failing')
		expect(
			providerStatus(
				provider({ usage: { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0 } }),
				now,
			),
		).toBe('unused')
		expect(providerStatus(provider({}), now)).toBe('ready')
	})

	it('does not call a provider ready when most of its calls fail', () => {
		const usage = { calls: 4, failures: 3, inputTokens: 0, outputTokens: 0 }
		expect(providerStatus(provider({ usage }), now)).toBe('unstable')
		expect(providerStatus(provider({ usage: { ...usage, failures: 1 } }), now)).toBe('ready')
	})
})
