import type { PushDevice } from '../api/channels-api'

export type PushProblem = 'unsupported' | 'ios' | 'insecure' | 'denied'

export const pushProblem = (): PushProblem | undefined => {
	if (!window.isSecureContext) return 'insecure'
	if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
		return /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'unsupported'
	}
	return Notification.permission === 'denied' ? 'denied' : undefined
}

export const keyBytes = (key: string): Uint8Array<ArrayBuffer> => {
	const text = atob(key.replaceAll('-', '+').replaceAll('_', '/'))
	return Uint8Array.from(text, (letter) => letter.charCodeAt(0))
}

const registration = async (): Promise<ServiceWorkerRegistration> => {
	await navigator.serviceWorker.register('/sw.js')
	return navigator.serviceWorker.ready
}

const sameKey = (subscription: PushSubscription, key: Uint8Array): boolean => {
	const used = subscription.options.applicationServerKey
	return !used || new Uint8Array(used).every((byte, index) => byte === key[index])
}

export const connectDevice = async (publicKey: string): Promise<PushDevice | PushProblem> => {
	const permission = await Notification.requestPermission()
	if (permission !== 'granted') return 'denied'
	const { pushManager } = await registration()
	const key = keyBytes(publicKey)
	const known = await pushManager.getSubscription()
	if (known && !sameKey(known, key)) await known.unsubscribe()
	const subscription = await pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: key,
	})
	const { endpoint, keys } = subscription.toJSON()
	if (!endpoint || !keys?.['p256dh'] || !keys['auth']) return 'unsupported'
	return { endpoint, p256dh: keys['p256dh'], auth: keys['auth'] }
}
