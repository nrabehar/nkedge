import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'nkedge-chart-guide'
const CLOSED = 'closed'

const listeners = new Set<() => void>()

const readOpen = (): boolean => {
	try {
		return localStorage.getItem(STORAGE_KEY) !== CLOSED
	} catch {
		return false
	}
}

let open = readOpen()

export const setGuideOpen = (next: boolean) => {
	open = next
	try {
		if (!next) localStorage.setItem(STORAGE_KEY, CLOSED)
	} finally {
		for (const listener of listeners) listener()
	}
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

export const useGuideOpen = () => useSyncExternalStore(subscribe, () => open)
