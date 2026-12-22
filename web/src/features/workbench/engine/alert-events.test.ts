import { symbolFor } from './script-symbol'
import { describe, expect, it } from 'vitest'

import { alertTitles, scriptEvents } from './alert-events'
import type { Bar } from './bar'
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

const bars: Bar[] = [
	{ time: 1, open: 10, high: 12, low: 9, close: 11, volume: 1 },
	{ time: 2, open: 11, high: 12, low: 8, close: 9, volume: 1 },
	{ time: 3, open: 9, high: 13, low: 9, close: 12, volume: 1 },
]

const analysis = () => compileCached(SOURCE).analysis

describe('script events', () => {
	it('lists the alert and order titles of a script', () => {
		expect(alertTitles(analysis(), 'alerts')).toEqual(['Up bar', 'Down bar'])
		expect(alertTitles(analysis(), 'orders')).toEqual(['Buy', 'Sell'])
	})

	it('collects alerts, optionally of one title', () => {
		const all = scriptEvents(
			analysis(),
			{ kind: 'script', scriptId: 's', source: 'alerts', title: undefined, params: {} },
			bars,
			60,
			symbolFor('T', undefined),
		)
		expect(all.map((item) => `${String(item.bar)}:${item.text}`)).toEqual([
			'0:Up bar',
			'1:Down bar',
			'2:Up bar',
		])
		const down = scriptEvents(
			analysis(),
			{ kind: 'script', scriptId: 's', source: 'alerts', title: 'Down bar', params: {} },
			bars,
			60,
			symbolFor('T', undefined),
		)
		expect(down.map((item) => item.bar)).toEqual([1])
	})

	it('collects strategy orders with a readable text', () => {
		const orders = scriptEvents(
			analysis(),
			{ kind: 'script', scriptId: 's', source: 'orders', title: undefined, params: {} },
			bars,
			60,
			symbolFor('T', undefined),
		)
		expect(orders.map((item) => item.text)).toEqual([
			'Enter long Buy',
			'Exit long Sell',
			'Enter long Buy',
		])
	})

	it('returns nothing without bars', () => {
		expect(
			scriptEvents(
				analysis(),
				{ kind: 'script', scriptId: 's', source: 'alerts', title: undefined, params: {} },
				[],
				60,
				symbolFor('T', undefined),
			),
		).toEqual([])
	})

	it('delivers the written message of an alert', () => {
		const source = [
			'indicator("M", overlay=True)',
			'',
			'alert when close > open as "Up bar", message="Up at " + fmt(close, "0.0")',
			'',
		].join('\n')
		const events = scriptEvents(
			compileCached(source).analysis,
			{ kind: 'script', scriptId: 's', source: 'alerts', title: undefined, params: {} },
			bars,
			60,
			symbolFor('T', undefined),
		)
		expect(events.map((item) => item.text)).toEqual(['Up at 11.0', 'Up at 12.0'])
	})
})
