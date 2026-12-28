import { describe, expect, it } from 'vitest'

import { RELEASE_KINDS, releaseKind } from './release-kind'

describe('releaseKind', () => {
	it.each([
		['Fed Interest Rate Decision', 'rate'],
		['Core Inflation Rate YoY', 'inflation'],
		['Core PCE Price Index MoM', 'inflation'],
		['Non Farm Payrolls', 'jobs'],
		['Unemployment Rate', 'unemployment'],
		['Initial Jobless Claims', 'unemployment'],
		['GDP Growth Rate QoQ', 'growth'],
		['Retail Sales MoM', 'consumers'],
		['ISM Manufacturing PMI', 'surveys'],
		['Michigan Consumer Sentiment', 'surveys'],
		['Durable Goods Orders MoM', 'factories'],
		['Existing Home Sales', 'housing'],
		['Balance of Trade', 'trade'],
		['EIA Crude Oil Stocks Change', 'energy'],
		['ECB President Lagarde Speech', 'speech'],
		['10-Year Note Auction', 'auction'],
		['Christmas Day Holiday', 'holiday'],
		['Something New', 'other'],
	])('reads %s as %s', (title, kind) => {
		expect(releaseKind(title)).toBe(kind)
	})

	it('explains each kind once', () => {
		expect(new Set(RELEASE_KINDS).size).toBe(RELEASE_KINDS.length)
	})
})
