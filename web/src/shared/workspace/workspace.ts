import { useSyncExternalStore } from 'react'

import { createLocalCopy } from './local-copy'
import { thisDevice } from './this-device'
import { workspaceApi } from './workspace-api'
import { createWorkspaceSync } from './workspace-sync'
import type { DocumentDefinition, DocumentStore } from './workspace-sync'

const SOONEST_REFRESH_MS = 3000

export const workspace = createWorkspaceSync({
	transport: workspaceApi,
	local: createLocalCopy(localStorage),
	device: thisDevice,
	online: () => navigator.onLine,
})

export const createDocument = <Value>(
	definition: DocumentDefinition<Value>,
): DocumentStore<Value> => workspace.document(definition)

export const useDocument = <Value>(store: DocumentStore<Value>): Value =>
	useSyncExternalStore(store.subscribe, store.get)

export const useWorkspaceStatus = () =>
	useSyncExternalStore(workspace.subscribeStatus, workspace.status)

export const watchWorkspace = (): (() => void) => {
	let lastRefresh = Date.now()
	let timer: ReturnType<typeof setTimeout> | undefined
	const refresh = () => {
		if (Date.now() - lastRefresh < SOONEST_REFRESH_MS) return
		lastRefresh = Date.now()
		void workspace.refresh()
	}
	const plan = () => {
		clearTimeout(timer)
		timer = setTimeout(() => {
			if (document.visibilityState === 'visible') refresh()
			plan()
		}, workspace.refreshEvery())
	}
	const onVisibility = () => {
		if (document.visibilityState === 'visible') refresh()
		else void workspace.flush()
	}
	const onOnline = () => {
		workspace.networkChanged()
		void workspace.refresh()
	}
	const onStorage = (event: StorageEvent) => {
		if (event.storageArea === localStorage) workspace.readOtherTab(event.key)
	}
	document.addEventListener('visibilitychange', onVisibility)
	window.addEventListener('focus', refresh)
	window.addEventListener('pagehide', workspace.writeNow)
	window.addEventListener('online', onOnline)
	window.addEventListener('offline', workspace.networkChanged)
	window.addEventListener('storage', onStorage)
	plan()
	return () => {
		clearTimeout(timer)
		document.removeEventListener('visibilitychange', onVisibility)
		window.removeEventListener('focus', refresh)
		window.removeEventListener('pagehide', workspace.writeNow)
		window.removeEventListener('online', onOnline)
		window.removeEventListener('offline', workspace.networkChanged)
		window.removeEventListener('storage', onStorage)
	}
}
