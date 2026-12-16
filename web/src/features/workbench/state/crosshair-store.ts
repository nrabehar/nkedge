import { useSyncExternalStore } from 'react'

import type { CrosshairSnapshot } from '../chart/workbench-layer'

let current: CrosshairSnapshot | undefined
const listeners = new Set<() => void>()

export const crosshairStore = {
	set: (snapshot: CrosshairSnapshot | undefined) => {
		current = snapshot
		for (const listener of listeners) listener()
	},
	get: () => current,
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useCrosshair = (): CrosshairSnapshot | undefined =>
	useSyncExternalStore(crosshairStore.subscribe, crosshairStore.get)
