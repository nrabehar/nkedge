import { describe, expect, it } from 'vitest'

import { closenessOf, frameCode, headlineOf, movementOf, placeOf, waitText } from './words'

const volatility = { hourly: 1, usual: 1, days: 60 }

describe('words', () => {
	it('names the place behind a currency', () => {
		expect(placeOf('EUR')).toBe('Euro area')
		expect(placeOf('JPY')).toBe('Japan')
		expect(placeOf('SPX')).toBe('US large companies')
	})

	it('shortens a time frame', () => {
		expect(frameCode('M15')).toBe('15m')
		expect(frameCode('D1')).toBe('1d')
	})

	it('calls a market unusual only at the edges', () => {
		expect(movementOf({ ...volatility, rank: 0.1, ratio: 0.5 })).toBe('calm')
		expect(movementOf({ ...volatility, rank: 0.3, ratio: 0.8 })).toBe('quiet')
		expect(movementOf({ ...volatility, rank: 0.5, ratio: 1 })).toBe('usual')
		expect(movementOf({ ...volatility, rank: 0.9, ratio: 1.6 })).toBe('lively')
	})

	it('never says buy without proof', () => {
		expect(headlineOf({ verdict: 'up', strong: true, proven: false, reason: null })).toBe(
			'leanUp',
		)
		expect(headlineOf({ verdict: 'up', strong: true, proven: true, reason: null })).toBe(
			'strongBuy',
		)
		expect(headlineOf({ verdict: 'wait', strong: false, proven: true, reason: 'news' })).toBe(
			'news',
		)
	})

	it('says how close two markets are', () => {
		expect(closenessOf(0.9)).toBe('strongSame')
		expect(closenessOf(-0.4)).toBe('opposite')
		expect(closenessOf(0.1)).toBe('none')
	})

	it('counts down in two parts at most', () => {
		expect(waitText(0, 10)).toBe('now')
		expect(waitText(90 * 60_000, 0)).toBe('1 h 30 min')
		expect(waitText(49 * 3_600_000, 0)).toBe('2 d 1 h')
	})
})
