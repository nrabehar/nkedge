import { useSyncExternalStore } from 'react'

import { chartAppearanceSchema } from './chart-appearance'
import type { ChartAppearance, ChartColorKey } from './chart-appearance'

const STORAGE_KEY = 'nkedge-chart-appearance'

const listeners = new Set<() => void>()

const readStoredAppearance = (): ChartAppearance => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		if (!stored) return {}
		const parsed = chartAppearanceSchema.safeParse(JSON.parse(stored))
		return parsed.success ? parsed.data : {}
	} catch {
		return {}
	}
}

let current = readStoredAppearance()

const notify = () => {
	for (const listener of listeners) listener()
}

const save = (next: ChartAppearance) => {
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
	current = readStoredAppearance()
	notify()
})

export const chartAppearanceStore = {
	get: () => current,
	setColor: (key: ChartColorKey, color: string) => save({ ...current, [key]: color }),
	resetColor: (key: ChartColorKey) => {
		const next = { ...current }
		delete next[key]
		save(next)
	},
	resetAll: () => save({}),
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useChartAppearance = () =>
	useSyncExternalStore(chartAppearanceStore.subscribe, chartAppearanceStore.get)
