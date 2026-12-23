import { describe, expect, it } from 'vitest'

import { describeAgent, describeMethods } from './session-labels'

describe('session labels', () => {
	it('names the browser and the system', () => {
		expect(
			describeAgent(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0',
			),
		).toBe('Edge on Windows')
		expect(describeAgent(null)).toBeNull()
	})

	it('reads sign-in methods', () => {
		expect(describeMethods(['passkey', 'oauth:github'])).toBe('a passkey, github')
	})
})
