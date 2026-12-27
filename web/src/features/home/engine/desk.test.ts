import { describe, expect, it } from 'vitest'

import { headlineOf, issuesOf, releaseGroups, stagesOf, untilLabel } from './desk'

const HOUR = 3_600_000
const at = (hour: number, importance = 2) => ({
	scheduledAt: new Date(hour * HOUR).toISOString(),
	importance,
})

describe('stagesOf', () => {
	it('points at the first empty stage only', () => {
		expect(
			stagesOf({ prices: 12, strategies: 0, models: 0, markets: 0, signals: 0 }).map(
				(stage) => stage.state,
			),
		).toEqual(['done', 'next', 'later', 'later', 'later'])
	})

	it('leaves out the stages someone may not see', () => {
		expect(stagesOf({ markets: 3, signals: 1 }).map((stage) => stage.key)).toEqual([
			'markets',
			'signals',
		])
	})
})

describe('headlineOf', () => {
	const base = { loading: false, failed: 0, issues: [], stages: stagesOf({ prices: 3 }) }

	it('puts problems before the next step', () => {
		const issues = issuesOf({ macro: 2, ai: 0 })
		const stages = stagesOf({ prices: 0 })
		expect(headlineOf({ ...base, issues, stages })).toEqual({ kind: 'issues', count: 1 })
	})

	it('never says all is well when a check failed', () => {
		expect(headlineOf({ ...base, failed: 1 })).toEqual({ kind: 'unknown' })
	})

	it('says everything runs once no stage is empty', () => {
		expect(headlineOf(base)).toEqual({ kind: 'running' })
	})
})

describe('releaseGroups', () => {
	it('groups what lands together and places it on the next 24 hours', () => {
		const groups = releaseGroups([at(8), at(1), at(14), at(8, 3), at(40)], 2 * HOUR)
		expect(groups.map((group) => [group.position, group.events.length])).toEqual([
			[0.25, 2],
			[0.5, 1],
		])
		expect(groups[0]?.events[0]?.importance).toBe(3)
	})
})

describe('untilLabel', () => {
	it('reads like a person would say it', () => {
		expect(untilLabel(new Date(45 * 60_000).toISOString(), 0)).toBe('45 min')
		expect(untilLabel(new Date(2 * HOUR).toISOString(), 0)).toBe('2 h')
		expect(untilLabel(new Date(2.5 * HOUR).toISOString(), 0)).toBe('2 h 30 min')
	})
})
