import { useEffect, useMemo, useRef, useState } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { frameSetOf, NO_FRAMES } from '../engine/frames'
import type { FrameSet } from '../engine/frames'
import { mergeBars } from '../engine/merge-bars'
import type { ResolutionCode } from '../engine/resolutions'

const LIMIT = 1500
const REFRESH_LIMIT = 20
const REFRESH_MS = 15_000

type Loaded = Partial<Record<ResolutionCode, readonly Bar[]>>

export const useFrames = (
	instrument: string | undefined,
	price: PriceSide,
	codes: readonly ResolutionCode[],
): FrameSet => {
	const scope = `${instrument ?? ''}|${price}`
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
			fetchBars({ instrument, resolution: code, price, limit: LIMIT })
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
				fetchBars({ instrument, resolution: code, price, limit: REFRESH_LIMIT })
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
		}, REFRESH_MS)
		return () => {
			active = false
			window.clearInterval(timer)
		}
	}, [instrument, price, scope, codes])

	return useMemo(
		() => (store.scope === scope && codes.length > 0 ? frameSetOf(store.loaded) : NO_FRAMES),
		[store, scope, codes],
	)
}
