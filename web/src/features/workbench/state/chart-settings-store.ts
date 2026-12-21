import { useSyncExternalStore } from 'react'

import { DEFAULT_SETTINGS, parseSettings, patchSettings, resetGroup } from './chart-settings'
import type { ChartSettings, SettingsGroup } from './chart-settings'

const STORAGE_KEY = 'nkedge-chart-settings'

const listeners = new Set<() => void>()

const readStored = (): ChartSettings => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		return stored ? parseSettings(JSON.parse(stored)) : DEFAULT_SETTINGS
	} catch {
		return DEFAULT_SETTINGS
	}
}

let current = readStored()

const notify = () => {
	for (const listener of listeners) listener()
}

const save = (next: ChartSettings) => {
	current = next
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
	} catch {
		return
	} finally {
		notify()
	}
}

window.addEventListener('storage', (event) => {
	if (event.key !== STORAGE_KEY && event.key !== null) return
	current = readStored()
	notify()
})

export const chartSettingsStore = {
	get: () => current,
	patch: <Group extends SettingsGroup>(group: Group, patch: Partial<ChartSettings[Group]>) =>
		save(patchSettings(current, group, patch)),
	reset: (group: SettingsGroup) => save(resetGroup(current, group)),
	resetAll: () => save(DEFAULT_SETTINGS),
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useChartSettings = () =>
	useSyncExternalStore(chartSettingsStore.subscribe, chartSettingsStore.get)
