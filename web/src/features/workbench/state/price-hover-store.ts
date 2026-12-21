import type { PriceHover } from '../chart/layer-types'

export type PriceHoverStore = {
	set: (hover: PriceHover | undefined) => void
	get: () => PriceHover | undefined
	subscribe: (listener: () => void) => () => void
}

export const createPriceHoverStore = (): PriceHoverStore => {
	let current: PriceHover | undefined
	const listeners = new Set<() => void>()
	return {
		set: (hover) => {
			current = hover
			for (const listener of listeners) listener()
		},
		get: () => current,
		subscribe: (listener) => {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
	}
}
