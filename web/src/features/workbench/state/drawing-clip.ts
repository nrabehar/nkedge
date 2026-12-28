import { useSyncExternalStore } from 'react'

import type { Drawing } from './workbench-state'

export type DrawingClip = Pick<Drawing, 'scriptId' | 'anchors' | 'params'> & {
	instrumentId: string
}

let current: DrawingClip | undefined
const listeners = new Set<() => void>()

export const drawingClip = {
	get: () => current,
	set: (clip: DrawingClip): void => {
		current = clip
		for (const listener of listeners) listener()
	},
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useDrawingClip = () => useSyncExternalStore(drawingClip.subscribe, drawingClip.get)
