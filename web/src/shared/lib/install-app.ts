import { useSyncExternalStore } from 'react'

type InstallEvent = Event & { prompt: () => Promise<unknown> }

export type InstallWay = 'prompt' | 'share-menu' | 'none'

const listeners = new Set<() => void>()
let offer: InstallEvent | undefined

const isInstallEvent = (event: Event): event is InstallEvent => 'prompt' in event

const isInstalled = () =>
	matchMedia('(display-mode: standalone)').matches ||
	('standalone' in navigator && navigator.standalone === true)

const isApplePhone = () => /iPhone|iPad/.test(navigator.userAgent)

const change = (next: InstallEvent | undefined) => {
	offer = next
	for (const listener of listeners) listener()
}

export const watchInstallOffer = () => {
	window.addEventListener('beforeinstallprompt', (event) => {
		if (!isInstallEvent(event)) return
		event.preventDefault()
		change(event)
	})
	window.addEventListener('appinstalled', () => change(undefined))
}

const installWay = (): InstallWay => {
	if (offer) return 'prompt'
	return isApplePhone() && !isInstalled() ? 'share-menu' : 'none'
}

export const installApp = async () => {
	const current = offer
	if (!current) return
	change(undefined)
	await current.prompt()
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

export const useInstallWay = () => useSyncExternalStore(subscribe, installWay)
