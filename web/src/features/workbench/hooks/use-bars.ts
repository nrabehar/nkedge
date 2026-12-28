import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { hasFixedLength } from '../engine/aggregate'
import { applyTick, applyTickCount, type LiveTick } from '../engine/live-tick'
import { mergeBars } from '../engine/merge-bars'
import { secondsOf, tickCount } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'
import { useLiveBars } from './use-live-bars'
import { useNativeResolutions } from './use-native-resolutions'
import { useLiveQuotes } from './use-live-quotes'
import { useChartLimits, within } from './use-chart-limits'
import { useChartSettings } from '../state/chart-settings-store'

const CATCH_UP_MARGIN = 2

export const catchUpBars = (reconcileSeconds: number, step: number): number =>
	Math.ceil(reconcileSeconds / Math.max(step, 1)) + CATCH_UP_MARGIN

export type BarsStatus = 'idle' | 'loading' | 'ready' | 'error'

type Slot = {
	key: string
	bars: Bar[]
	status: BarsStatus
	exhausted: boolean
	loadingOlder: boolean
}

const EMPTY: Slot = { key: '', bars: [], status: 'idle', exhausted: false, loadingOlder: false }

export type BarsSource = {
	instrument: string | undefined
	resolution: ResolutionCode
	price: PriceSide
}

const keyOf = (
	instrument: string | undefined,
	resolution: string,
	price: string,
	attempt: number,
	sources: string,
) => (instrument ? `${instrument}|${resolution}|${price}|${attempt}|${sources}` : '')

export const useBars = ({ instrument, resolution, price }: BarsSource) => {
	const [attempt, setAttempt] = useState(0)
	const natives = useNativeResolutions()
	const sources = natives.map((native) => native.code).join(',')
	const key = keyOf(instrument, resolution, price, attempt, sources)
	const [slot, setSlot] = useState<Slot>(EMPTY)
	const latest = useRef(slot)
	const reconcileRef = useRef<(() => void) | undefined>(undefined)
	const ticks = tickCount(resolution)
	const fixed = hasFixedLength(resolution)
	const step = secondsOf(resolution)
	const { pageSize, reconcile: reconcileSeconds } = useChartSettings().data
	const page = within(pageSize, useChartLimits()?.candles.max)
	const catchUp = within(catchUpBars(reconcileSeconds, step), useChartLimits()?.candles.max)

	useEffect(() => {
		latest.current = slot
	}, [slot])

	const patch = useCallback(
		(target: string, change: (current: Slot) => Slot) =>
			setSlot((current) => (current.key === target ? change(current) : current)),
		[],
	)

	useEffect(() => {
		if (!instrument) return undefined
		const target = keyOf(instrument, resolution, price, attempt, sources)
		let active = true
		fetchBars({ instrument, resolution, price, limit: page })
			.then((bars) => {
				if (!active) return
				setSlot({
					key: target,
					bars,
					status: 'ready',
					exhausted: bars.length === 0,
					loadingOlder: false,
				})
			})
			.catch(() => {
				if (active) setSlot({ ...EMPTY, key: target, status: 'error' })
			})
		const reconcile = () => {
			const last = latest.current.bars.at(-1)
			if (!last || latest.current.key !== target || document.hidden) return
			fetchBars({ instrument, resolution, price, from: last.time, limit: catchUp })
				.then((incoming) => {
					if (!active) return
					const settled = fixed
						? incoming.filter((bar) => bar.time !== last.time)
						: incoming
					if (settled.length === 0) return
					patch(target, (current) => ({
						...current,
						bars: mergeBars(current.bars, settled),
					}))
				})
				.catch(() => undefined)
		}
		const timer =
			ticks === undefined ? window.setInterval(reconcile, reconcileSeconds * 1000) : undefined
		reconcileRef.current = ticks === undefined ? reconcile : undefined
		return () => {
			active = false
			reconcileRef.current = undefined
			window.clearInterval(timer)
		}
	}, [
		instrument,
		resolution,
		price,
		patch,
		attempt,
		fixed,
		sources,
		ticks,
		page,
		catchUp,
		reconcileSeconds,
	])

	const onBar = useCallback(
		(bar: Bar) =>
			setSlot((current) => {
				if (current.key !== key || current.status !== 'ready') return current
				const last = current.bars.at(-1)
				if (last && bar.time < last.time) return current
				if (last && bar.time === last.time) {
					return { ...current, bars: [...current.bars.slice(0, -1), bar] }
				}
				return { ...current, bars: [...current.bars, bar] }
			}),
		[key],
	)
	const onReconnect = useCallback(() => reconcileRef.current?.(), [])
	const latestTime =
		slot.key === key && slot.status === 'ready' ? slot.bars.at(-1)?.time : undefined
	const feed = useLiveBars(
		{
			instrument: fixed && ticks === undefined ? instrument : undefined,
			step,
			offset: latestTime === undefined ? undefined : latestTime % step,
			price,
		},
		onBar,
		onReconnect,
	)

	const onTick = useCallback(
		(_instrument: string, tick: LiveTick) =>
			setSlot((current) => {
				if (current.key !== key || current.status !== 'ready') return current
				const next =
					ticks === undefined
						? applyTick(current.bars, tick, price, step)
						: applyTickCount(current.bars, tick, price, ticks)
				return next === current.bars ? current : { ...current, bars: [...next] }
			}),
		[key, price, step, ticks],
	)
	const quoteFeed = useLiveQuotes(
		instrument && (!fixed || ticks !== undefined) ? [instrument] : [],
		onTick,
		ticks === undefined ? 'latest' : 'every',
	)

	const loadOlder = useCallback(() => {
		const current = latest.current
		const first = current.bars[0]
		if (!instrument || !first || current.exhausted || current.loadingOlder || !current.key)
			return
		const target = current.key
		patch(target, (state) => ({ ...state, loadingOlder: true }))
		fetchBars({ instrument, resolution, price, to: first.time, limit: page })
			.then((older) => {
				patch(target, (state) => ({
					...state,
					bars: mergeBars(older, state.bars),
					exhausted: older.length === 0,
					loadingOlder: false,
				}))
			})
			.catch(() => patch(target, (state) => ({ ...state, loadingOlder: false })))
	}, [instrument, resolution, price, patch, page])

	const reload = useCallback(() => setAttempt((value) => value + 1), [])

	const current = slot.key === key && key !== ''
	return {
		bars: current ? slot.bars : EMPTY.bars,
		status: current ? slot.status : key === '' ? ('idle' as const) : ('loading' as const),
		loadingOlder: current && slot.loadingOlder,
		exhausted: current && slot.exhausted,
		feed: feed === 'idle' ? quoteFeed : feed,
		loadOlder,
		reload,
	}
}
