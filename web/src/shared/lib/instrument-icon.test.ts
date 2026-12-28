import { describe, expect, it } from 'vitest'

import { cryptoBase, flagUrl, iconFor } from './instrument-icon'

describe('instrument icons', () => {
	it('strips the quote currency from crypto symbols', () => {
		expect(cryptoBase('BTCUSD')).toBe('BTC')
		expect(cryptoBase('ETH/USDT')).toBe('ETH')
		expect(cryptoBase('USD')).toBe('USD')
	})

	it('derives a flag from the first letters of a currency code', () => {
		expect(flagUrl('EUR')).toBe('https://flagcdn.com/w40/eu.png')
		expect(flagUrl('USD')).toBe('https://flagcdn.com/w40/us.png')
	})

	it('shows two flags for a currency pair', () => {
		const icon = iconFor({ symbol: 'EURUSD', type: 'CURRENCIES' })
		expect(icon.kind).toBe('pair')
		if (icon.kind === 'pair') {
			expect(icon.base[0]).toContain('/eu.')
			expect(icon.quote[0]).toContain('/us.')
		}
	})

	it('picks crypto and share logos by type', () => {
		const crypto = iconFor({ symbol: 'SOLUSD', type: 'CRYPTOCURRENCIES' })
		expect(crypto.kind === 'single' && crypto.sources[0]).toContain('/sol.')
		const share = iconFor({ symbol: 'AAPL', type: 'SHARES' })
		expect(share.kind === 'single' && share.sources[0]).toContain('/AAPL.')
	})

	it('draws a symbol for metals, energy and coins', () => {
		expect(iconFor({ symbol: 'GOLD', type: 'COMMODITIES' })).toMatchObject({ glyph: 'metal' })
		expect(iconFor({ symbol: 'NATURALGAS', type: 'COMMODITIES' })).toMatchObject({
			glyph: 'gas',
		})
		expect(iconFor({ symbol: 'BTCUSD', type: 'CRYPTOCURRENCIES' })).toMatchObject({
			glyph: 'bitcoin',
		})
	})

	it('shows the flag of the country of an index', () => {
		const icon = iconFor({ symbol: 'UK100', type: 'INDICES' })
		expect(icon.kind === 'single' && icon.sources[0]).toContain('/gb.')
		expect(iconFor({ symbol: 'VIX', type: 'INDICES' })).toEqual({ kind: 'none', label: 'VIX' })
	})
})
