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
import { useChartSettings } from '../state/chart-settings-store'

export const useReplay = (bars: readonly Bar[]) => {
	const { replaySpeed, replayStep } = useChartSettings().trading
	const [state, setState] = useState<ReplayState>(() => ({ ...IDLE_REPLAY, speed: replaySpeed }))

	const view = useMemo(() => visibleBars(bars, state), [bars, state])

	useEffect(() => {
		if (!state.playing) return undefined
		const timer = window.setInterval(
			() => setState((current) => stepReplay(current, bars, 1)),
			replayStep / state.speed,
		)
		return () => window.clearInterval(timer)
	}, [state.playing, state.speed, bars, replayStep])

	return {
		state,
		view,
		selecting: state.active && state.cursor === undefined,
		start: useCallback(() => setState(startReplay), []),
		stop: useCallback(() => setState({ ...stopReplay(), speed: replaySpeed }), [replaySpeed]),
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
