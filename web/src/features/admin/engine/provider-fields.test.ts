import { describe, expect, it } from 'vitest'

import {
	buildConfig,
	commonResolutions,
	missingFields,
	secretNameOf,
	secretReference,
	sinceDate,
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

	it('keeps the resolutions every list supports', () => {
		expect(
			commonResolutions([
				['M1', 'H2', 'D1'],
				['M1', 'D1'],
				['D1', 'M1', 'W1'],
			]),
		).toEqual(['M1', 'D1'])
		expect(commonResolutions([])).toEqual([])
	})

	it('parses dates', () => {
		expect(sinceDate('2024-01-02')?.toISOString()).toBe('2024-01-02T00:00:00.000Z')
		expect(sinceDate('nope')).toBeUndefined()
	})
})
