import { useSyncExternalStore } from 'react'

export type SharedCursor = { source: string; time: number | undefined }

const IDLE: SharedCursor = { source: '', time: undefined }

let current = IDLE
const listeners = new Set<() => void>()

export const cursorSync = {
	set: (source: string, time: number | undefined) => {
		if (current.source === source && current.time === time) return
		current = { source, time }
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

export const useSharedCursor = (): SharedCursor =>
	useSyncExternalStore(cursorSync.subscribe, cursorSync.get)
