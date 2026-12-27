import { describe, expect, it } from 'vitest'

import type { Validation } from '../api/fundamentals-api'
import {
	ageLabel,
	contributionRows,
	countdown,
	directionOf,
	horizonLabel,
	signedPercent,
	stanceOf,
	strengthLadder,
	validationGrid,
	delayText,
	influenceStates,
} from './bias-format'

const cell = (factor: string, horizonMinutes: number): Validation => ({
	factor,
	horizonMinutes,
	computedAt: '',
	samples: 10,
	ic: 0.1,
	tStat: 2,
	hitRate: 0.5,
	passed: false,
	folds: [],
})

describe('bias format', () => {
	it('names the stance from the score', () => {
		expect(stanceOf(0.5)).toBe('strong_long')
		expect(stanceOf(0.2)).toBe('lean_long')
		expect(stanceOf(0.05)).toBe('neutral')
		expect(stanceOf(-0.2)).toBe('lean_short')
		expect(stanceOf(-0.9)).toBe('strong_short')
		expect(directionOf(-0.9)).toBe('down')
		expect(directionOf(0.01)).toBe('flat')
	})

	it('prints signed percentages with a true minus', () => {
		expect(signedPercent(0.423)).toBe('+42')
		expect(signedPercent(-0.07)).toBe('−7')
		expect(signedPercent(0.001)).toBe('0')
	})

	it('counts down to the end of a blackout', () => {
		const now = Date.parse('2026-12-04T13:30:00Z')
		expect(countdown('2026-12-04T13:34:05Z', now)).toBe('4:05')
		expect(countdown('2026-12-04T13:00:00Z', now)).toBe('0:00')
	})

	it('ranks currencies from strongest to weakest', () => {
		const board = {
			computedAt: null,
			weights: {
				surprise: 1,
				rates: 1,
				expectations: 1,
				risk: 1,
				geo: 1,
				positioning: 1,
				funding: 1,
				anticipation: 1,
				tone: 1,
			},
			subjects: [
				{ subject: 'EUR', score: -0.1, factors: {}, drivers: [] },
				{ subject: 'USD', score: 0.3, factors: {}, drivers: [] },
			],
		}
		expect(strengthLadder(board).map((row) => row.subject)).toEqual(['USD', 'EUR'])
	})

	it('scales factor bars against the largest contribution', () => {
		expect(contributionRows({ rates: -0.2, surprise: 0.4 })).toEqual([
			{ factor: 'surprise', value: 0.4, share: 1 },
			{ factor: 'rates', value: -0.2, share: 0.5 },
		])
	})

	it('lays validations out by factor and horizon', () => {
		const grid = validationGrid([cell('combined', 240), cell('rates', 60), cell('rates', 240)])
		expect(grid.horizons).toEqual([60, 240])
		expect(grid.rows.map((row) => row.factor)).toEqual(['rates', 'combined'])
		expect(grid.rows[1]?.cells[0]).toBeUndefined()
		expect(horizonLabel(1440)).toBe('1d')
		expect(horizonLabel(240)).toBe('4h')
		expect(horizonLabel(15)).toBe('15m')
	})

	it('labels how long ago a source last succeeded', () => {
		const now = Date.parse('2026-12-27T12:00:00Z')
		expect(ageLabel('2026-12-27T11:59:50Z', now)).toBe('now')
		expect(ageLabel('2026-12-27T11:15:00Z', now)).toBe('45m ago')
		expect(ageLabel('2026-12-27T02:00:00Z', now)).toBe('10h ago')
		expect(ageLabel('2026-12-20T12:00:00Z', now)).toBe('7d ago')
	})

	it('sums up each influence with its best proven delay', () => {
		const row = (factor: string, horizonMinutes: number, tStat: number, passed: boolean) => ({
			factor,
			horizonMinutes,
			computedAt: '',
			samples: tStat === 0 ? 0 : 500,
			ic: 0,
			tStat,
			hitRate: 0.5 + tStat / 100,
			passed,
			folds: [],
		})
		const states = influenceStates([
			row('rates', 60, 3, true),
			row('rates', 240, 4, true),
			row('risk', 60, 1, false),
			row('tone', 60, 0, false),
			row('combined', 60, 9, true),
		])
		expect(states).toHaveLength(3)
		expect(states.find((item) => item.factor === 'rates')).toEqual({
			factor: 'rates',
			provenAt: 240,
			hitRate: 0.54,
		})
		expect(states.find((item) => item.factor === 'risk')?.provenAt).toBeUndefined()
		expect(states.find((item) => item.factor === 'tone')?.hitRate).toBeUndefined()
		expect([60, 240, 1440, 45].map(delayText)).toEqual([
			'1 hour',
			'4 hours',
			'1 day',
			'45 minutes',
		])
	})
})
