import type { Bar } from './bar'

export const REPLAY_SPEEDS = [1, 2, 5, 10, 30] as const

export type ReplayState = {
	active: boolean
	cursor: number | undefined
	playing: boolean
	speed: (typeof REPLAY_SPEEDS)[number]
}

export const IDLE_REPLAY: ReplayState = {
	active: false,
	cursor: undefined,
	playing: false,
	speed: 1,
}

export const startReplay = (state: ReplayState): ReplayState => ({
	...state,
	active: true,
	cursor: undefined,
	playing: false,
})

export const stopReplay = (): ReplayState => IDLE_REPLAY

const lastIndexAtOrBefore = (bars: readonly Bar[], time: number): number => {
	let low = 0
	let high = bars.length - 1
	let found = -1
	while (low <= high) {
		const middle = (low + high) >> 1
		if ((bars[middle]?.time ?? Number.POSITIVE_INFINITY) <= time) {
			found = middle
			low = middle + 1
		} else {
			high = middle - 1
		}
	}
	return found
}

export const visibleBars = (bars: readonly Bar[], state: ReplayState): readonly Bar[] => {
	if (!state.active || state.cursor === undefined) return bars
	const index = lastIndexAtOrBefore(bars, state.cursor)
	return index < 0 ? [] : bars.slice(0, index + 1)
}

export const selectBar = (state: ReplayState, bars: readonly Bar[], time: number): ReplayState => {
	const index = lastIndexAtOrBefore(bars, time)
	const bar = index < 0 ? undefined : bars[index]
	return bar ? { ...state, cursor: bar.time, playing: false } : state
}

export const stepReplay = (
	state: ReplayState,
	bars: readonly Bar[],
	direction: 1 | -1,
): ReplayState => {
	if (state.cursor === undefined) return state
	const index = lastIndexAtOrBefore(bars, state.cursor)
	const target = Math.min(bars.length - 1, Math.max(0, index + direction))
	const bar = bars[target]
	if (!bar) return state
	const atEnd = target >= bars.length - 1
	return { ...state, cursor: bar.time, playing: state.playing && !atEnd }
}

export const togglePlay = (state: ReplayState, bars: readonly Bar[]): ReplayState => {
	if (state.cursor === undefined) return state
	const index = lastIndexAtOrBefore(bars, state.cursor)
	if (index >= bars.length - 1) return { ...state, playing: false }
	return { ...state, playing: !state.playing }
}

export const setSpeed = (state: ReplayState, speed: ReplayState['speed']): ReplayState => ({
	...state,
	speed,
})
