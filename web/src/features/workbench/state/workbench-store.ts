import { useSyncExternalStore } from 'react'

import { createDocument } from '@/shared/workspace'

import { parseResolution } from '../engine/resolutions'

import { chartSettingsStore } from './chart-settings-store'
import { EMPTY_HISTORY, record, redo, undo } from './history'
import type { History, Travel } from './history'
import {
	joinParts,
	parsePlace,
	parseShared,
	placeOf,
	sameShared,
	sharedOf,
} from './workbench-parts'
import type { Place, SharedWork } from './workbench-parts'
import { DEFAULT_STATE } from './workbench-state'
import type { WorkbenchState } from './workbench-state'

const LEGACY_KEY = 'nkedge-workbench'
const PLACE_KEY = 'nkedge-chart-place'

const listeners = new Set<() => void>()

const readPlace = (): Place => {
	try {
		const stored = localStorage.getItem(PLACE_KEY) ?? localStorage.getItem(LEGACY_KEY)
		return parsePlace(stored ? JSON.parse(stored) : undefined)
	} catch {
		return parsePlace(undefined)
	}
}

const writePlace = (next: Place): void => {
	try {
		localStorage.setItem(PLACE_KEY, JSON.stringify(next))
	} catch {
		return
	}
}

let place = readPlace()
writePlace(place)

const work = createDocument<SharedWork>({
	key: 'chart.workspace',
	fallback: sharedOf(DEFAULT_STATE),
	parse: parseShared,
	legacyKey: LEGACY_KEY,
})

let current = joinParts(work.get(), place)
let history: History = EMPTY_HISTORY
let flags = { canUndo: false, canRedo: false }

const syncFlags = () => {
	const canUndo = history.past.length > 0
	const canRedo = history.future.length > 0
	if (canUndo !== flags.canUndo || canRedo !== flags.canRedo) flags = { canUndo, canRedo }
}

const persist = (before: WorkbenchState) => {
	if (!sameShared(before, current)) work.set(sharedOf(current))
	place = placeOf(current)
	writePlace(place)
}

const notify = () => {
	for (const listener of listeners) listener()
}

work.subscribe((source) => {
	if (source === 'here') return
	current = joinParts(work.get(), place)
	history = EMPTY_HISTORY
	syncFlags()
	notify()
})

const travel = (move: (history: History, state: WorkbenchState) => Travel | undefined) => {
	const result = move(history, current)
	if (!result) return
	const before = current
	current = result.state
	history = result.history
	syncFlags()
	persist(before)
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
		persist(before)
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
