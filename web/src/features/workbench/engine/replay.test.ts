import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import {
	IDLE_REPLAY,
	selectBar,
	setSpeed,
	startReplay,
	stepReplay,
	togglePlay,
	visibleBars,
} from './replay'

const bars: Bar[] = [10, 20, 30, 40, 50].map((time) => ({
	time,
	open: 1,
	high: 1,
	low: 1,
	close: 1,
	volume: 1,
}))

describe('replay', () => {
	it('shows every bar until a start bar is chosen', () => {
		expect(visibleBars(bars, IDLE_REPLAY)).toBe(bars)
		expect(visibleBars(bars, startReplay(IDLE_REPLAY))).toBe(bars)
	})

	it('cuts the bars after the chosen one', () => {
		const state = selectBar(startReplay(IDLE_REPLAY), bars, 33)
		expect(state.cursor).toBe(30)
		expect(visibleBars(bars, state).map((bar) => bar.time)).toEqual([10, 20, 30])
	})

	it('ignores a click before the first bar', () => {
		const started = startReplay(IDLE_REPLAY)
		expect(selectBar(started, bars, 1)).toBe(started)
	})

	it('steps forward and back within the bars', () => {
		let state = selectBar(startReplay(IDLE_REPLAY), bars, 20)
		state = stepReplay(state, bars, 1)
		expect(state.cursor).toBe(30)
		state = stepReplay(stepReplay(state, bars, -1), bars, -1)
		expect(state.cursor).toBe(10)
		expect(stepReplay(state, bars, -1).cursor).toBe(10)
		const end = selectBar(state, bars, 50)
		expect(stepReplay(end, bars, 1).cursor).toBe(50)
	})

	it('does nothing before a start bar is chosen', () => {
		const started = startReplay(IDLE_REPLAY)
		expect(stepReplay(started, bars, 1)).toBe(started)
		expect(togglePlay(started, bars)).toBe(started)
	})

	it('plays until the last bar and then stops', () => {
		let state = togglePlay(selectBar(startReplay(IDLE_REPLAY), bars, 40), bars)
		expect(state.playing).toBe(true)
		state = stepReplay(state, bars, 1)
		expect(state.cursor).toBe(50)
		expect(state.playing).toBe(false)
		expect(togglePlay(state, bars).playing).toBe(false)
	})

	it('keeps the cursor when older bars are loaded', () => {
		const state = selectBar(startReplay(IDLE_REPLAY), bars, 30)
		const older: Bar[] = [{ ...bars[0]!, time: 0 }, ...bars]
		expect(visibleBars(older, state).map((bar) => bar.time)).toEqual([0, 10, 20, 30])
	})

	it('sets the speed', () => {
		expect(setSpeed(IDLE_REPLAY, 10).speed).toBe(10)
	})
})
