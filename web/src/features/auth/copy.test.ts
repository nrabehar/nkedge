import { describe, expect, it } from 'vitest'

import { byMethods } from './copy'

const text = { both: 'both', passkey: 'passkey', providers: 'providers' }

describe('byMethods', () => {
	it('names only the methods that are available', () => {
		expect(byMethods(text, { passkey: true, providers: false })).toBe('passkey')
		expect(byMethods(text, { passkey: false, providers: true })).toBe('providers')
		expect(byMethods(text, { passkey: true, providers: true })).toBe('both')
		expect(byMethods(text, { passkey: false, providers: false })).toBe('both')
	})
})
