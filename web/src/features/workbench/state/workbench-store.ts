import { useSyncExternalStore } from 'react'

import { DEFAULT_STATE, parseState } from './workbench-state'
import type { WorkbenchState } from './workbench-state'

const STORAGE_KEY = 'nkedge-workbench'

const listeners = new Set<() => void>()

const readStored = (): WorkbenchState => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		return stored ? parseState(JSON.parse(stored)) : DEFAULT_STATE
	} catch {
		return DEFAULT_STATE
	}
}

let current = readStored()

const notify = () => {
	for (const listener of listeners) listener()
}

window.addEventListener('storage', (event) => {
	if (event.key !== STORAGE_KEY && event.key !== null) return
	current = readStored()
	notify()
})

export const workbenchStore = {
	get: () => current,
	update: (change: (state: WorkbenchState) => WorkbenchState) => {
		current = change(current)
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
		} catch {
			return
		} finally {
			notify()
		}
	},
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useWorkbench = () => useSyncExternalStore(workbenchStore.subscribe, workbenchStore.get)
