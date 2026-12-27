import { describe, expect, it } from 'vitest'

import type { BiasSettings } from '../api/fundamentals-api'
import { factorDataBody, factorDataOf, invalidRows } from './factor-data'

const sections = {
	surprise: { inversePatterns: ['jobless'], importanceWeights: [0, 0.25, 0.6, 1], clip: 3 },
	rates: { refs: ['boe:IUDSNPY'], horizonDays: 20 },
	risk: {
		refs: ['cboe:VIX'],
		curves: [{ front: 'cboe:VIX9D', back: 'cboe:VIX' }],
		havens: { JPY: 1, AUD: -0.8 },
		lookbackDays: 250,
	},
	geo: { refs: [], havens: { XAU: 1 } },
	anticipation: { maps: [{ pattern: '^cpi$', ref: 'x:CPI', scale: 0.1, sign: 1 }] },
	tone: { useAi: true, kindWeights: { minutes: 0.8 } },
	aliases: { GOLD: { base: 'XAU', quote: 'USD' } },
}
const settings = { ...sections, weights: {} } as unknown as BiasSettings

describe('factor data', () => {
	it('gives everything back unchanged when nothing is edited', () => {
		expect(factorDataBody(settings, factorDataOf(settings))).toEqual(sections)
	})

	it('writes codes in capitals', () => {
		const draft = factorDataOf(settings)
		const rows = { ...draft.rows, geoHavens: [{ key: ' chf ', weight: '0.5' }] }
		expect(factorDataBody(settings, { ...draft, rows })?.geo).toMatchObject({
			havens: { CHF: 0.5 },
		})
	})

	it('refuses repeats, values out of range and broken patterns', () => {
		expect([
			...invalidRows('riskHavens', [
				{ key: 'JPY', weight: '1' },
				{ key: 'jpy', weight: '1' },
				{ key: 'USD', weight: '5' },
			]),
		]).toEqual([1, 2])
		expect(
			invalidRows('maps', [{ pattern: '(cpi', ref: 'x:CPI', scale: '1', sign: '1' }]).size,
		).toBe(1)
		expect([
			...invalidRows('riskCurves', [
				{ front: 'cboe:VIX', back: 'cboe:VIX3M' },
				{ front: 'cboe:VIX', back: 'cboe:VIX' },
			]),
		]).toEqual([1])
		const draft = factorDataOf(settings)
		const rows = { ...draft.rows, aliases: [{ symbol: '', base: 'XAU', quote: 'USD' }] }
		expect(factorDataBody(settings, { ...draft, rows })).toBeUndefined()
	})
})
