import { describe, expect, it } from 'vitest'

import { callFailure } from './call-failure'

describe('callFailure', () => {
	it.each([
		['api.groq.com: TypeError UND_ERR_CONNECT_TIMEOUT', 'unreachable'],
		['HTTP 400 {"error":{"message":"Failed to validate JSON."}}', 'bad_format'],
		['HTTP 401 invalid key', 'key_refused'],
		['HTTP 429 slow down', 'rate_limited'],
		['HTTP 404 model not found', 'unknown_model'],
		['HTTP 503', 'provider_down'],
		['HTTP 422 nope', 'rejected'],
		['empty answer', 'other'],
	])('reads %s as %s', (error, expected) => {
		expect(callFailure(error)).toBe(expected)
	})
})
