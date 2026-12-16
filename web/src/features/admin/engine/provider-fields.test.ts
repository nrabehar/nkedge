import { describe, expect, it } from 'vitest'

import {
	buildConfig,
	missingFields,
	parseSymbols,
	secretNameOf,
	secretReference,
	sinceDate,
} from './provider-fields'

describe('provider fields', () => {
	it('wraps secret fields as references and keeps plain ones', () => {
		expect(buildConfig('oanda', { accountId: ' 101-1 ', token: 'oanda_token' })).toEqual({
			accountId: '101-1',
			token: '{{secret:oanda_token}}',
		})
	})

	it('skips blank values', () => {
		expect(buildConfig('capital', { apiKey: 'k', identifier: '', password: ' ' })).toEqual({
			apiKey: '{{secret:k}}',
		})
	})

	it('lists missing fields', () => {
		expect(missingFields('capital', { apiKey: 'k' })).toEqual(['identifier', 'password'])
		expect(missingFields('oanda', { accountId: 'a', token: 't' })).toEqual([])
	})

	it('round-trips secret references', () => {
		expect(secretNameOf(secretReference('a.b-c'))).toBe('a.b-c')
		expect(secretNameOf('plain')).toBeUndefined()
		expect(secretNameOf(undefined)).toBeUndefined()
	})

	it('parses symbols and dates', () => {
		expect(parseSymbols('eurusd, GBPUSD;eurusd\nXAUUSD')).toEqual([
			'eurusd',
			'GBPUSD',
			'XAUUSD',
		])
		expect(sinceDate('2024-01-02')?.toISOString()).toBe('2024-01-02T00:00:00.000Z')
		expect(sinceDate('nope')).toBeUndefined()
	})
})
