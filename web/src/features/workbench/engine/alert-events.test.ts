import { describe, expect, it } from 'vitest'

import { alertTitles } from './alert-events'
import { compileCached } from './compile-cache'

const SOURCE = [
	'strategy("S", overlay=True)',
	'',
	'alert when close > open as "Up bar"',
	'alert when close < open as "Down bar"',
	'enter long when close > open as "Buy"',
	'exit long when close < open as "Sell"',
	'',
].join('\n')

const analysis = () => compileCached(SOURCE).analysis

describe('script events', () => {
	it('lists the alert and order titles of a script', () => {
		expect(alertTitles(analysis(), 'alerts')).toEqual(['Up bar', 'Down bar'])
		expect(alertTitles(analysis(), 'orders')).toEqual(['Buy', 'Sell'])
	})
})
