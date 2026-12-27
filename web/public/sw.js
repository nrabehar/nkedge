importScripts('/sw-push.js')

const BUILD = 'dev'
const SHELL = []

const PAGES = `nkedge-pages-${BUILD}`
const ASSETS = 'nkedge-assets'
const MOST_ASSETS = 400
const PAGE_FILES = [
	'/',
	'/favicon.svg',
	'/theme-init.js',
	'/manifest.webmanifest',
	'/icons/icon-192.png',
]

const install = async () => {
	const pages = await caches.open(PAGES)
	await pages.addAll(PAGE_FILES.map((path) => new Request(path, { cache: 'reload' })))
	const assets = await caches.open(ASSETS)
	const missing = []
	for (const path of SHELL) if (!(await assets.match(path))) missing.push(path)
	await assets.addAll(missing)
}

const clean = async () => {
	for (const name of await caches.keys()) {
		if (name.startsWith('nkedge-pages-') && name !== PAGES) await caches.delete(name)
	}
	const assets = await caches.open(ASSETS)
	const stored = await assets.keys()
	const old = stored.filter((request) => !SHELL.includes(new URL(request.url).pathname))
	const extra = Math.max(0, stored.length - MOST_ASSETS)
	await Promise.all(old.slice(0, extra).map((request) => assets.delete(request)))
	await self.clients.claim()
}

const fromAssets = async (request) => {
	const assets = await caches.open(ASSETS)
	const stored = await assets.match(request)
	if (stored) return stored
	const response = await fetch(request)
	if (response.ok) await assets.put(request, response.clone())
	return response
}

const networkFirst = async (request, fallback) => {
	try {
		return await fetch(request)
	} catch (error) {
		const pages = await caches.open(PAGES)
		const stored = await pages.match(fallback)
		if (stored) return stored
		throw error
	}
}

if (BUILD !== 'dev') {
	self.addEventListener('install', (event) => event.waitUntil(install()))
	self.addEventListener('activate', (event) => event.waitUntil(clean()))
	self.addEventListener('fetch', (event) => {
		const { request } = event
		const { origin, pathname } = new URL(request.url)
		if (request.method !== 'GET' || origin !== self.location.origin) return
		if (pathname.startsWith('/assets/')) return event.respondWith(fromAssets(request))
		if (PAGE_FILES.includes(pathname)) {
			return event.respondWith(networkFirst(request, pathname))
		}
		if (request.mode === 'navigate' && !pathname.startsWith('/api/')) {
			return event.respondWith(networkFirst(request, '/'))
		}
	})
}

self.addEventListener('message', (event) => {
	if (event.data === 'use-new-version') self.skipWaiting()
})
