import { useEffect, useMemo, useRef, useState } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { frameSetOf, NO_FRAMES } from '../engine/frames'
import type { FrameSet } from '../engine/frames'
import { mergeBars } from '../engine/merge-bars'
import { secondsOf } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'
import { useChartSettings } from '../state/chart-settings-store'

import { catchUpBars } from './use-bars'
import { useChartLimits, within } from './use-chart-limits'

type Loaded = Partial<Record<ResolutionCode, readonly Bar[]>>

export const useFrames = (
	instrument: string | undefined,
	price: PriceSide,
	codes: readonly ResolutionCode[],
): FrameSet => {
	const scope = `${instrument ?? ''}|${price}`
	const { extraBars, refresh } = useChartSettings().data
	const most = useChartLimits()?.candles.max
	const limit = within(extraBars, most)
	const [store, setStore] = useState<{ scope: string; loaded: Loaded }>({ scope, loaded: {} })
	const latest = useRef(store)

	useEffect(() => {
		latest.current = store
	}, [store])

	useEffect(() => {
		if (!instrument || codes.length === 0) return undefined
		let active = true
		for (const code of codes) {
			if (latest.current.scope === scope && latest.current.loaded[code]) continue
			fetchBars({ instrument, resolution: code, price, limit })
				.then((bars) => {
					if (!active) return
					setStore((current) => ({
						scope,
						loaded: {
							...(current.scope === scope ? current.loaded : {}),
							[code]: bars,
						},
					}))
				})
				.catch(() => undefined)
		}
		const timer = window.setInterval(() => {
			if (document.hidden) return
			for (const code of codes) {
				fetchBars({
					instrument,
					resolution: code,
					price,
					limit: within(catchUpBars(refresh, secondsOf(code)), most),
				})
					.then((incoming) => {
						if (!active || incoming.length === 0) return
						setStore((current) => {
							const known = current.loaded[code]
							if (current.scope !== scope || !known) return current
							return {
								scope,
								loaded: { ...current.loaded, [code]: mergeBars(known, incoming) },
							}
						})
					})
					.catch(() => undefined)
			}
		}, refresh * 1000)
		return () => {
			active = false
			window.clearInterval(timer)
		}
	}, [instrument, price, scope, codes, limit, most, refresh])

	return useMemo(
		() => (store.scope === scope && codes.length > 0 ? frameSetOf(store.loaded) : NO_FRAMES),
		[store, scope, codes],
	)
}
