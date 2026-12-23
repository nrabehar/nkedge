import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { nativeResolutions, resolutionSchema } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'

const STORAGE_KEY = 'nkedge-interval-favorites'

const listeners = new Set<() => void>()

const readStored = (): readonly ResolutionCode[] | undefined => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		if (!stored) return undefined
		const parsed = z.array(resolutionSchema).safeParse(JSON.parse(stored))
		return parsed.success ? parsed.data : undefined
	} catch {
		return undefined
	}
}

let stored = readStored()
let defaults: { from: unknown; codes: readonly ResolutionCode[] } = { from: undefined, codes: [] }

const current = (): readonly ResolutionCode[] => {
	if (stored) return stored
	const natives = nativeResolutions.get()
	if (defaults.from !== natives) {
		defaults = { from: natives, codes: natives.map((native) => native.code) }
	}
	return defaults.codes
}

const notify = () => {
	for (const listener of listeners) listener()
}

const save = (next: readonly ResolutionCode[]) => {
	stored = next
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
	stored = readStored()
	notify()
})

nativeResolutions.subscribe(() => {
	if (!stored) notify()
})

export const intervalFavoritesStore = {
	get: current,
	add: (code: ResolutionCode) => {
		const list = current()
		if (!list.includes(code)) save([...list, code])
	},
	toggle: (code: ResolutionCode) => {
		const list = current()
		save(list.includes(code) ? list.filter((item) => item !== code) : [...list, code])
	},
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const useIntervalFavorites = () =>
	useSyncExternalStore(intervalFavoritesStore.subscribe, intervalFavoritesStore.get)
