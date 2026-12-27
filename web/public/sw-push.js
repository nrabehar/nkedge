const RENEW_URL = '/api/v1/notification-channels/push/renew'

const readPayload = (event) => {
	try {
		return event.data ? event.data.json() : {}
	} catch {
		return {}
	}
}

self.addEventListener('push', (event) => {
	const {
		title = 'NkEdge',
		body = '',
		url = '/notifications',
		tag,
		urgent,
		at,
	} = readPayload(event)
	event.waitUntil(
		self.registration.showNotification(title, {
			body,
			tag,
			icon: '/favicon.svg',
			requireInteraction: Boolean(urgent),
			timestamp: at,
			data: { url },
		}),
	)
})

const openPage = async (address) => {
	const url = new URL(address, self.location.origin)
	const target = url.origin === self.location.origin ? url.href : self.location.origin
	const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
	const open = pages.find((page) => page.url === target)
	if (open) return open.focus()
	return self.clients.openWindow(target)
}

self.addEventListener('notificationclick', (event) => {
	event.notification.close()
	event.waitUntil(openPage(event.notification.data?.url ?? '/notifications'))
})

const renew = async (event) => {
	const previous = event.oldSubscription
	if (!previous) return
	const next =
		event.newSubscription ?? (await self.registration.pushManager.subscribe(previous.options))
	const { endpoint, keys } = next.toJSON()
	await fetch(RENEW_URL, {
		method: 'POST',
		credentials: 'include',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			previous: previous.endpoint,
			subscription: { endpoint, p256dh: keys.p256dh, auth: keys.auth },
		}),
	})
}

self.addEventListener('pushsubscriptionchange', (event) => event.waitUntil(renew(event)))
