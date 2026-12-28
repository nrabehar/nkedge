import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { createDocument } from '@/shared/workspace'

import { nativeResolutions, resolutionSchema } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'

const parse = (stored: unknown): readonly ResolutionCode[] | null => {
	const parsed = z.array(resolutionSchema).safeParse(stored)
	return parsed.success ? parsed.data : null
}

const listeners = new Set<() => void>()

const chosen = createDocument<readonly ResolutionCode[] | null>({
	key: 'chart.intervals',
	fallback: null,
	parse,
	legacyKey: 'nkedge-interval-favorites',
})

let defaults: { from: unknown; codes: readonly ResolutionCode[] } = { from: undefined, codes: [] }

const current = (): readonly ResolutionCode[] => {
	const stored = chosen.get()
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

const save = (next: readonly ResolutionCode[]) => chosen.set(next)

chosen.subscribe(notify)

nativeResolutions.subscribe(() => {
	if (!chosen.get()) notify()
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
