import type { AnyRouter, ParsedLocation } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { appCopy } from '@/app/copy'

import { recordVisit, type Entry, type Origins } from './origin'

const STORAGE_KEY = 'nkedge-origins'
const originsSchema = z.record(
	z.string(),
	z.object({ title: z.string(), index: z.number() }).nullable(),
)

const listeners = new Set<() => void>()

const read = (): Origins => {
	try {
		return originsSchema.parse(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}'))
	} catch {
		return {}
	}
}

let origins = read()
let title: string = appCopy.titles.home

const keyOf = ({ state }: ParsedLocation): string => {
	const { __TSR_key: key = 'first' } = state
	return key
}

export const positionOf = ({ state }: ParsedLocation): number => {
	const { __TSR_index: index } = state
	return index
}

const entryOf = (location: ParsedLocation): Entry => ({
	key: keyOf(location),
	index: positionOf(location),
	path: location.pathname,
	menu: location.state.menu ?? false,
})

export const trackOrigins = (router: AnyRouter) => {
	const readTitle = () => {
		const key = router.state.matches.findLast((match) => match.staticData.titleKey)?.staticData
			.titleKey
		title = appCopy.titles[key ?? 'home'].replace(' · Admin', '')
	}
	router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
		if (!fromLocation) return
		const next = recordVisit(origins, entryOf(fromLocation), entryOf(toLocation), title)
		if (next === origins) return
		origins = next
		try {
			sessionStorage.setItem(STORAGE_KEY, JSON.stringify(origins))
		} catch {
			sessionStorage.removeItem(STORAGE_KEY)
		}
		for (const listener of listeners) listener()
	})
	router.subscribe('onResolved', readTitle)
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

export const useOrigin = (location: ParsedLocation) => {
	const all = useSyncExternalStore(subscribe, () => origins)
	return all[keyOf(location)] ?? undefined
}
