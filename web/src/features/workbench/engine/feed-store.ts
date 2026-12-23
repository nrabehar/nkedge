import { FUNDAMENTAL_PREFIX } from '@nkedge/script'
import type { FeedRow } from '@nkedge/script'
import { useSyncExternalStore } from 'react'

import { fetchFeed, fetchFundamentals } from '../api/feed-api'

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

export const parseFundamentalKey = (
	key: string,
): { dataset: string; symbol: string } | undefined => {
	if (!key.startsWith(FUNDAMENTAL_PREFIX)) return undefined
	const rest = key.slice(FUNDAMENTAL_PREFIX.length)
	const split = rest.indexOf(':')
	if (split <= 0) return undefined
	return { dataset: rest.slice(0, split), symbol: rest.slice(split + 1) }
}

const load = (key: string, request: Promise<readonly FeedRow[]>): void => {
	void request
		.then((loaded) => {
			rows = { ...rows, [key]: loaded }
			bump()
		})
		.catch(() => {
			started.delete(key)
		})
}

export const requestFeeds = (urls: readonly string[]): void => {
	for (const url of urls) {
		if (isShapeKey(url) || started.has(url) || url in rows) continue
		started.add(url)
		const fundamental = parseFundamentalKey(url)
		if (fundamental) {
			load(url, fetchFundamentals(fundamental.dataset, fundamental.symbol))
			continue
		}
		let host: string
		try {
			host = new URL(url).hostname
		} catch {
			continue
		}
		if (!approve(host)) continue
		load(url, fetchFeed(url))
	}
}
