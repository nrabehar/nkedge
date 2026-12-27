import { useSyncExternalStore } from 'react'

import { parseResolution } from '../engine/resolutions'

import { chartSettingsStore } from './chart-settings-store'
import { EMPTY_HISTORY, record, redo, undo } from './history'
import type { History, Travel } from './history'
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
let history: History = EMPTY_HISTORY
let flags = { canUndo: false, canRedo: false }

const syncFlags = () => {
	const canUndo = history.past.length > 0
	const canRedo = history.future.length > 0
	if (canUndo !== flags.canUndo || canRedo !== flags.canRedo) flags = { canUndo, canRedo }
}

const persist = () => {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
	} catch {
		return
	}
}

const notify = () => {
	for (const listener of listeners) listener()
}

window.addEventListener('storage', (event) => {
	if (event.key !== STORAGE_KEY && event.key !== null) return
	current = readStored()
	history = EMPTY_HISTORY
	syncFlags()
	notify()
})

const travel = (move: (history: History, state: WorkbenchState) => Travel | undefined) => {
	const result = move(history, current)
	if (!result) return
	current = result.state
	history = result.history
	syncFlags()
	persist()
	notify()
}

export const workbenchStore = {
	get: () => current,
	update: (change: (state: WorkbenchState) => WorkbenchState) => {
		const before = current
		current = change(current)
		history = record(
			history,
			before,
			current,
			Date.now(),
			chartSettingsStore.get().data.undoSteps,
		)
		syncFlags()
		persist()
		notify()
	},
	undo: () => travel(undo),
	redo: () => travel(redo),
	flags: () => flags,
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useWorkbench = () => useSyncExternalStore(workbenchStore.subscribe, workbenchStore.get)

export const useHistoryFlags = () =>
	useSyncExternalStore(workbenchStore.subscribe, workbenchStore.flags)

export const openMarket = (instrumentId: string, resolution?: string) =>
	workbenchStore.update((state) => ({
		...state,
		instrumentId,
		resolution: resolution && parseResolution(resolution) ? resolution : state.resolution,
	}))
