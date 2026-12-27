import { useSyncExternalStore } from 'react'

import { workspace } from '@/shared/workspace'

const CHECK_EVERY_MS = 30 * 60_000
const RELOADED_KEY = 'nkedge-reloaded-at'
const RELOAD_AGAIN_MS = 60_000

const listeners = new Set<() => void>()
let waiting: ServiceWorker | undefined
let accepted = false

const announce = (worker: ServiceWorker) => {
	waiting = worker
	for (const listener of listeners) listener()
}

const watch = (registration: ServiceWorkerRegistration) => {
	const offerIfReady = (worker: ServiceWorker | null) => {
		if (worker?.state === 'installed' && navigator.serviceWorker.controller) announce(worker)
	}
	offerIfReady(registration.waiting)
	registration.addEventListener('updatefound', () => {
		const worker = registration.installing
		worker?.addEventListener('statechange', () => offerIfReady(worker))
	})
	const check = () => void registration.update().catch(() => undefined)
	setInterval(check, CHECK_EVERY_MS)
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') check()
	})
}

const reloadOnce = () => {
	const last = Number(sessionStorage.getItem(RELOADED_KEY) ?? 0)
	if (Date.now() - last < RELOAD_AGAIN_MS) return false
	sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
	workspace.writeNow()
	location.reload()
	return true
}

export const watchForNewVersion = () => {
	window.addEventListener('vite:preloadError', (event) => {
		if (navigator.onLine && reloadOnce()) event.preventDefault()
	})
	if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (accepted) location.reload()
	})
	window.addEventListener('load', () => {
		navigator.serviceWorker
			.register('/sw.js')
			.then(watch)
			.catch(() => undefined)
	})
}

export const openNewVersion = async () => {
	accepted = true
	await workspace.flush()
	waiting?.postMessage('use-new-version')
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

export const useVersionWaiting = () => useSyncExternalStore(subscribe, () => waiting)
