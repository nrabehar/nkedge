import { describe, expect, it } from 'vitest'

import {
	balanceOf,
	factorReadings,
	headlineOf,
	leanOf,
	needlePoint,
	outcomeOf,
	strongestParts,
} from './reading'

const proof = {
	cases: 1374,
	hitRate: 0.44,
	averageMove: -0.19,
	tStat: -2,
	goodPeriods: 1,
	periods: 5,
	horizonMinutes: 240,
	from: 0,
	to: 1,
	passed: false,
}

describe('analysis reading', () => {
	it('says buy or sell only when the past proves it', () => {
		const up = { verdict: 'up', strong: true, reason: null } as const
		expect(headlineOf({ ...up, proven: false })).toBe('leanUp')
		expect(headlineOf({ ...up, proven: true })).toBe('strongBuy')
		expect(headlineOf({ ...up, verdict: 'down', strong: false, proven: true })).toBe('sell')
	})

	it('explains why it stays aside', () => {
		const aside = { strong: false, proven: true } as const
		expect(headlineOf({ ...aside, verdict: 'wait', reason: 'news' })).toBe('news')
		expect(headlineOf({ ...aside, verdict: 'neutral', reason: 'economy_against' })).toBe(
			'economyAgainst',
		)
		expect(headlineOf({ ...aside, verdict: 'neutral', reason: null })).toBe('neutral')
	})

	it('sums up the test honestly', () => {
		expect(outcomeOf(proof)).toBe('losing')
		expect(outcomeOf({ ...proof, averageMove: 0.04 })).toBe('unclear')
		expect(outcomeOf({ ...proof, cases: 4 })).toBe('few')
		expect(outcomeOf({ ...proof, passed: true })).toBe('passed')
	})

	it('names the two strongest reasons of a frame', () => {
		const frame = {
			resolution: 'H1',
			score: 0.5,
			trend: 0.8,
			momentum: -0.9,
			structure: 0.2,
			stretch: 0,
			rsi: 50,
			closedAt: new Date(0),
		}
		expect(strongestParts(frame)).toEqual([
			{ part: 'momentum', lean: 'down' },
			{ part: 'trend', lean: 'up' },
		])
	})

	it('reads each economic factor in a fixed order', () => {
		const readings = factorReadings([
			{ factor: 'risk', value: -0.3 },
			{ factor: 'surprise', value: 0.02 },
			{ factor: 'unknown', value: 1 },
			{ factor: 'rates', value: 0.4 },
		])
		expect(readings).toEqual([
			{ factor: 'surprise', lean: 'flat' },
			{ factor: 'rates', lean: 'up' },
			{ factor: 'risk', lean: 'down' },
		])
		expect(balanceOf(readings.map((item) => item.lean))).toBe('flat')
		expect(balanceOf(['up', 'up', 'down'])).toBe('up')
	})

	it('points the needle', () => {
		expect(leanOf(0.1)).toBe('flat')
		expect(needlePoint(0, 10)).toEqual({ x: 0, y: -10 })
		expect(needlePoint(5, 10).x).toBeCloseTo(10)
	})
})
