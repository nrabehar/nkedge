import { describe, expect, it } from 'vitest'

import { createMarketClock } from './market-clock'

describe('market clock', () => {
	it('follows the market time even when the local clock is 13 seconds off', () => {
		let local = 1_000_000
		const clock = createMarketClock(() => local)
		clock.observe(1_013_000, 1_000_000)
		local += 5000
		expect(clock.now()).toBe(1_018_000)
	})

	it('keeps the least delayed sample so transport latency does not shift the clock', () => {
		const clock = createMarketClock(() => 0)
		clock.observe(13_000 - 900, 0)
		clock.observe(13_000 - 120, 0)
		clock.observe(13_000 - 500, 0)
		expect(clock.offset()).toBe(12_880)
	})

	it('ignores absurd samples and resets', () => {
		const clock = createMarketClock(() => 0)
		clock.observe(1e12, 0)
		expect(clock.offset()).toBe(0)
		clock.observe(4000, 0)
		clock.reset()
		expect(clock.offset()).toBe(0)
	})
})
