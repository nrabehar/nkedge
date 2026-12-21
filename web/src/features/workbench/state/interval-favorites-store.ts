import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { DEFAULT_FAVORITES, resolutionSchema } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'

const STORAGE_KEY = 'nkedge-interval-favorites'

const listeners = new Set<() => void>()

const readStored = (): readonly ResolutionCode[] => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		if (!stored) return DEFAULT_FAVORITES
		const parsed = z.array(resolutionSchema).safeParse(JSON.parse(stored))
		return parsed.success ? parsed.data : DEFAULT_FAVORITES
	} catch {
		return DEFAULT_FAVORITES
	}
}

let current = readStored()

const save = (next: readonly ResolutionCode[]) => {
	current = next
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
	} catch {
		return
	} finally {
		for (const listener of listeners) listener()
	}
}

window.addEventListener('storage', (event) => {
	if (event.key !== STORAGE_KEY && event.key !== null) return
	current = readStored()
	for (const listener of listeners) listener()
})

export const intervalFavoritesStore = {
	get: () => current,
	add: (code: ResolutionCode) => {
		if (!current.includes(code)) save([...current, code])
	},
	toggle: (code: ResolutionCode) =>
		save(current.includes(code) ? current.filter((item) => item !== code) : [...current, code]),
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useIntervalFavorites = () =>
	useSyncExternalStore(intervalFavoritesStore.subscribe, intervalFavoritesStore.get)
