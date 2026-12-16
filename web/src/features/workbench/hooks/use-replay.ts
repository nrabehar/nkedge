import { useCallback, useEffect, useMemo, useState } from 'react'

import type { Bar } from '../engine/bar'
import {
	IDLE_REPLAY,
	selectBar,
	setSpeed,
	startReplay,
	stepReplay,
	stopReplay,
	togglePlay,
	visibleBars,
} from '../engine/replay'
import type { ReplayState } from '../engine/replay'

const BASE_MS = 1000

export const useReplay = (bars: readonly Bar[]) => {
	const [state, setState] = useState<ReplayState>(IDLE_REPLAY)

	const view = useMemo(() => visibleBars(bars, state), [bars, state])

	useEffect(() => {
		if (!state.playing) return undefined
		const timer = window.setInterval(
			() => setState((current) => stepReplay(current, bars, 1)),
			BASE_MS / state.speed,
		)
		return () => window.clearInterval(timer)
	}, [state.playing, state.speed, bars])

	return {
		state,
		view,
		selecting: state.active && state.cursor === undefined,
		start: useCallback(() => setState(startReplay), []),
		stop: useCallback(() => setState(stopReplay()), []),
		select: useCallback(
			(time: number) => setState((current) => selectBar(current, bars, time)),
			[bars],
		),
		step: useCallback(
			(direction: 1 | -1) => setState((current) => stepReplay(current, bars, direction)),
			[bars],
		),
		toggle: useCallback(() => setState((current) => togglePlay(current, bars)), [bars]),
		speed: useCallback(
			(value: ReplayState['speed']) => setState((current) => setSpeed(current, value)),
			[],
		),
	}
}
