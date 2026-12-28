import { describe, expect, it } from 'vitest'

import { releaseName } from './release-name'

describe('releaseName', () => {
	it.each([
		['Retail Sales YoY', 'Retail Sales over a year'],
		['GDP q/q', 'Growth of the economy (GDP) over a quarter'],
		['GDP Growth Rate QoQ Adv', 'Growth of the economy (GDP) over a quarter (early figure)'],
		['Goods Trade Balance Adv', 'Goods Trade Balance (early figure)'],
		['CFTC EUR Non-Commercial Net Positions', 'Bets of big traders on EUR'],
		['3-Month Bill Auction Allotted at High', '3-Month Bill Auction'],
		[
			'S&P/Case-Shiller 20-City Home Price MoM s.a',
			'S&P/Case-Shiller 20-City Home Price over a month',
		],
		['Chicago PMI', 'Chicago company survey (PMI)'],
		['Unemployment Rate', 'Unemployment Rate'],
	])('writes %s in words', (title, name) => {
		expect(releaseName(title)).toBe(name)
	})
})
