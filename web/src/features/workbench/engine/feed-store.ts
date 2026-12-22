import type { FeedRow } from '@nkedge/script'
import { useSyncExternalStore } from 'react'

import { fetchFeed } from '../api/feed-api'

import { isShapeKey } from './shape-feeds'

export type FeedSet = Readonly<Record<string, readonly FeedRow[]>>

const APPROVED_KEY = 'nkedge.feed.hosts'

let rows: Readonly<Record<string, readonly FeedRow[]>> = {}
const listeners = new Set<() => void>()
const started = new Set<string>()

const subscribe = (listener: () => void): (() => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

const bump = (): void => {
	for (const listener of listeners) listener()
}

export const feedRows = (): Readonly<Record<string, readonly FeedRow[]>> => rows

export const useFeedRows = (): Readonly<Record<string, readonly FeedRow[]>> =>
	useSyncExternalStore(subscribe, feedRows, feedRows)

const approvedHosts = (): string[] => {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(APPROVED_KEY) ?? '[]')
		return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : []
	} catch {
		return []
	}
}

const approve = (host: string): boolean => {
	if (approvedHosts().includes(host)) return true
	const accepted = window.confirm(
		`A script wants to download data from ${host}.\n\nThe request goes through the server and sends nothing from your chart. Allow it?`,
	)
	if (accepted) localStorage.setItem(APPROVED_KEY, JSON.stringify([...approvedHosts(), host]))
	return accepted
}

export const requestFeeds = (urls: readonly string[]): void => {
	for (const url of urls) {
		if (isShapeKey(url) || started.has(url) || url in rows) continue
		started.add(url)
		let host: string
		try {
			host = new URL(url).hostname
		} catch {
			continue
		}
		if (!approve(host)) continue
		void fetchFeed(url)
			.then((loaded) => {
				rows = { ...rows, [url]: loaded }
				bump()
			})
			.catch(() => {
				started.delete(url)
			})
	}
}
