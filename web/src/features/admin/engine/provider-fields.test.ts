import { describe, expect, it } from 'vitest'

import {
	buildConfig,
	missingFields,
	secretNameOf,
	secretReference,
	freshSecretName,
} from './provider-fields'
import type { ProviderField } from './provider-fields'

const fields: ProviderField[] = [
	{ key: 'accountId', label: 'Account', secret: false, required: true },
	{ key: 'token', label: 'Token', secret: true, required: true },
	{ key: 'note', label: 'Note', secret: false, required: false },
]

describe('provider fields', () => {
	it('wraps secret fields as references and keeps plain ones', () => {
		expect(buildConfig(fields, { accountId: ' 101-1 ', token: 'oanda_token' })).toEqual({
			accountId: '101-1',
			token: '{{secret:oanda_token}}',
		})
	})

	it('skips blank values', () => {
		expect(buildConfig(fields, { accountId: 'a', token: ' ' })).toEqual({ accountId: 'a' })
	})

	it('lists the missing required fields only', () => {
		expect(missingFields(fields, { accountId: 'a' })).toEqual(['token'])
		expect(missingFields(fields, { accountId: 'a', token: 't' })).toEqual([])
	})

	it('round-trips secret references', () => {
		expect(secretNameOf(secretReference('a.b-c'))).toBe('a.b-c')
		expect(secretNameOf('plain')).toBeUndefined()
		expect(secretNameOf(undefined)).toBeUndefined()
	})
})

describe('freshSecretName', () => {
	it('derives a vault name from the source and never reuses one', () => {
		expect(freshSecretName('Capital démo', 'apiKey', new Set())).toBe('capital-demo.apiKey')
		expect(freshSecretName('A', 'key', new Set(['a.key', 'a.key-2']))).toBe('a.key-3')
	})
})
