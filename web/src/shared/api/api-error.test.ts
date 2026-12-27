import { describe, expect, it } from 'vitest'

import { apiErrorCode, apiErrorDetail, isUnreachable } from './api-error'
import { HttpError } from './http-client'

describe('api errors', () => {
	it('reads the code and detail of a problem response', () => {
		const error = new HttpError(400, { code: 'ai_provider_failed', detail: 'HTTP 401' })
		expect(apiErrorCode(error)).toBe('ai_provider_failed')
		expect(apiErrorDetail(error)).toBe('HTTP 401')
	})

	it('ignores anything that is not a problem response', () => {
		expect(apiErrorCode(new Error('x'))).toBeUndefined()
		expect(apiErrorDetail(new HttpError(500, 'oops'))).toBeUndefined()
	})

	it('tells a server that does not answer from a bug', () => {
		expect(isUnreachable(new HttpError(502, ''))).toBe(true)
		expect(isUnreachable(new TypeError('Failed to fetch'))).toBe(true)
		expect(isUnreachable(new HttpError(500, ''))).toBe(false)
		expect(isUnreachable(new TypeError('x is undefined'))).toBe(false)
	})
})
