import { describe, expect, it } from 'vitest'

import {
	newsBetween,
	newsKnownAt,
	newsMarks,
	newsVerdict,
	placeMarks,
	uniqueNews,
} from './chart-news'
import type { NewsEvent } from './chart-news'

const news = (patch: Partial<NewsEvent> = {}): NewsEvent => ({
	id: 'a',
	title: 'PPI MoM',
	subject: 'USD',
	importance: 2,
	scheduledAt: '2026-01-05T13:30:00.000Z',
	unit: '%',
	actual: 0.1,
	forecast: null,
	previous: null,
	...patch,
})

const at = (text: string) => Date.parse(text) / 1000

describe('uniqueNews', () => {
	it('keeps the fuller copy when two sources publish the same figure', () => {
		const fuller = news({ id: 'b', title: 'PPI m/m', forecast: 0.2 })
		expect(uniqueNews([news(), fuller]).map((item) => item.id)).toEqual(['b'])
	})
})

describe('newsBetween', () => {
	it('takes what lands inside the candle, most important first', () => {
		const major = news({ id: 'b', title: 'CPI', importance: 3 })
		const next = news({ id: 'c', scheduledAt: '2026-01-05T14:00:00.000Z' })
		const from = at('2026-01-05T13:00:00Z')
		expect(newsBetween([news(), major, next], from, from + 3600).map((x) => x.id)).toEqual([
			'b',
			'a',
		])
	})
})

describe('newsMarks', () => {
	it('groups what falls in the same candle', () => {
		const marks = newsMarks([news(), news({ id: 'b', importance: 3 })], 3600)
		expect(marks).toHaveLength(1)
		expect(marks[0]?.time).toBe(at('2026-01-05T13:00:00Z'))
		expect(marks[0]?.importance).toBe(3)
	})
})

describe('placeMarks', () => {
	it('joins marks that would overlap and drops those out of view', () => {
		const marks = [0, 5, 50, 500].map((time) => ({ time, importance: 2, events: [news()] }))
		const placed = placeMarks(marks, (time) => time, 100, 20)
		expect(placed.map((item) => [item.x, item.marks.length])).toEqual([
			[0, 2],
			[50, 1],
		])
	})
})

describe('newsVerdict', () => {
	it('compares with what was expected, then with the last figure', () => {
		const now = at('2026-01-05T13:30:00Z')
		expect(newsVerdict(news({ forecast: 0.2 }), now)).toBe('lower')
		expect(newsVerdict(news({ previous: 0 }), now)).toBe('up')
		expect(newsVerdict(news({ actual: null, forecast: 0.2 }), now)).toBe('waiting')
		expect(newsVerdict(news({ actual: null }), now + 7200)).toBe('missing')
	})
})

describe('newsKnownAt', () => {
	it('never shows a figure before its time during a replay', () => {
		const before = at('2026-01-05T13:00:00Z')
		expect(newsKnownAt([news()], before)[0]?.actual).toBeNull()
		expect(newsKnownAt([news()], before + 3600)[0]?.actual).toBe(0.1)
	})
})
