import { describe, expect, it } from 'vitest'

import { distances, heldFor } from './signal-outcome'
import { strategyStory } from './strategy-story'
import { makeSignal } from './test-fixtures'

describe('signal outcome', () => {
	it('measures risk and reward from the entry', () => {
		expect(distances(makeSignal({ entryPrice: 100, stop: 99, target: 103 }))).toEqual({
			risk: 1,
			reward: 3,
		})
		expect(distances(makeSignal({ orderPrice: 200, stop: 199 }))).toEqual({
			risk: 0.5,
			reward: undefined,
		})
	})

	it('says how long a trade lasted once it is over', () => {
		const entryAt = '2026-01-01T10:00:00Z'
		expect(heldFor(makeSignal({ entryAt, exitAt: '2026-01-01T15:00:00Z' }))).toBe('5 hours')
		expect(heldFor(makeSignal({ entryAt }))).toBeUndefined()
	})

	it('explains known strategies and stays honest about the others', () => {
		expect(strategyStory('strategy-rsi', 'long')).toMatch(/fell/)
		expect(strategyStory('my-own', 'long')).toMatch(/no plain explanation/)
	})
})
