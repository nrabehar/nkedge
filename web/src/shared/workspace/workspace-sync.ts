import { HttpError } from '$api/http-client'

import type { DocumentKey } from './document-names'
import type { LocalCopy, LocalRecord } from './local-copy'
import { mergeValues, sameValue } from './merge'
import type { MergeInput } from './merge'
import type { RemoteDocument, WorkspaceTransport } from './workspace-api'

export type ChangeSource = 'here' | 'elsewhere'

export type DocumentDefinition<Value> = {
	key: DocumentKey
	fallback: Value
	parse: (stored: unknown) => Value
	legacyKey?: string
	merge?: (input: MergeInput) => unknown
}

export type SyncState = 'saved' | 'saving' | 'offline' | 'refused' | 'paused'

export type SyncStatus = {
	state: SyncState
	savedAt?: number
	reason?: string
	keys: readonly DocumentKey[]
}

export type DocumentStore<Value> = {
	key: DocumentKey
	get: () => Value
	set: (next: Value) => void
	update: (change: (current: Value) => Value) => void
	reset: () => void
	subscribe: (listener: (source: ChangeSource) => void) => () => void
}

type Document = {
	definition: DocumentDefinition<unknown>
	value: unknown
	revision: number
	savedAt: string | undefined
	base: unknown
	unsaved: boolean
	written: unknown
	sending: boolean
	refused: string | undefined
	generation: number
	pushTimer: ReturnType<typeof setTimeout> | undefined
	firstChangeAt: number | undefined
	listeners: Set<(source: ChangeSource) => void>
}

const LOCAL_WRITE_MS = 250
const LONGEST_WAIT_MS = 10_000
const RETRY_FIRST_MS = 2000
const RETRY_MAX_MS = 60_000

const codeOf = (error: HttpError): string => {
	const { body } = error
	return typeof body === 'object' &&
		body !== null &&
		'code' in body &&
		typeof body.code === 'string'
		? body.code
		: 'refused'
}

const isRefusal = (error: unknown): error is HttpError =>
	error instanceof HttpError && [400, 404, 413, 422].includes(error.status)

const isSignedOut = (error: unknown) =>
	error instanceof HttpError &&
	(error.status === 401 || error.status === 403 || codeOf(error) === 'workspace_other_account')

export const createWorkspaceSync = ({
	transport,
	local,
	device,
	online = () => true,
}: {
	transport: WorkspaceTransport
	local: LocalCopy
	device: string | null
	online?: () => boolean
}) => {
	const documents = new Map<DocumentKey, Document>()
	const statusListeners = new Set<() => void>()
	const pendingWrites = new Set<Document>()
	let account = local.account()
	let connected = false
	let session = 0
	let saveDelayMs = 1500
	let refreshMs = 30_000
	let failing = false
	let deviceFull = false
	let retryMs = RETRY_FIRST_MS
	let retryTimer: ReturnType<typeof setTimeout> | undefined
	let writeTimer: ReturnType<typeof setTimeout> | undefined
	let lastSavedAt: number | undefined
	let refreshing: Promise<void> | undefined
	let refreshQueued = false
	let status: SyncStatus = { state: 'paused', keys: [] }

	const readStatus = (): SyncStatus => {
		const all = [...documents.values()]
		const refused = all.filter((document) => document.refused)
		const waiting = all.filter((document) => document.unsaved)
		const saved = lastSavedAt === undefined ? {} : { savedAt: lastSavedAt }
		const named = (items: Document[]) => items.map((item) => item.definition.key)
		if (refused.length > 0) {
			return {
				state: 'refused',
				reason: refused[0]?.refused ?? 'refused',
				keys: named(refused),
				...saved,
			}
		}
		if (failing || !online()) {
			return {
				state: 'offline',
				keys: named(waiting),
				...(deviceFull ? { reason: 'device_full' } : {}),
				...saved,
			}
		}
		if (!connected) return { state: 'paused', keys: named(waiting), ...saved }
		return { state: waiting.length > 0 ? 'saving' : 'saved', keys: named(waiting), ...saved }
	}

	const announce = () => {
		const next = readStatus()
		if (sameValue(next, status)) return
		status = next
		for (const listener of statusListeners) listener()
	}

	const recordOf = (document: Document): LocalRecord => ({
		value: document.value,
		revision: document.revision,
		...(document.savedAt === undefined ? {} : { savedAt: document.savedAt }),
		...(document.unsaved ? { unsaved: true } : {}),
		...(document.unsaved && document.base !== undefined ? { base: document.base } : {}),
	})

	const writeNow = () => {
		clearTimeout(writeTimer)
		writeTimer = undefined
		for (const document of pendingWrites) {
			if (local.write(account, document.definition.key, recordOf(document))) {
				document.written = document.value
				deviceFull = false
			} else deviceFull = true
		}
		pendingWrites.clear()
	}

	const write = (document: Document) => {
		pendingWrites.add(document)
		writeTimer ??= setTimeout(writeNow, LOCAL_WRITE_MS)
	}

	const notify = (document: Document, source: ChangeSource) => {
		for (const listener of document.listeners) listener(source)
	}

	const load = (document: Document) => {
		const { key, fallback, parse, legacyKey } = document.definition
		const record = local.read(account, key) ?? local.claim(account, key, legacyKey)
		clearTimeout(document.pushTimer)
		document.pushTimer = undefined
		document.firstChangeAt = undefined
		document.value = record ? parse(record.value) : fallback
		document.revision = record?.revision ?? 0
		document.savedAt = record?.savedAt
		document.unsaved = record?.unsaved ?? false
		document.base = record?.base
		document.written = document.value
		document.refused = undefined
		document.generation += 1
	}

	const failed = () => {
		failing = true
		clearTimeout(retryTimer)
		retryTimer = setTimeout(() => void refresh(), retryMs)
		retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
		announce()
	}

	const answered = () => {
		failing = false
		retryMs = RETRY_FIRST_MS
		clearTimeout(retryTimer)
		retryTimer = undefined
	}

	const stopSession = () => {
		connected = false
		session += 1
		announce()
	}

	const handleFailure = (document: Document | undefined, error: unknown) => {
		if (isSignedOut(error)) return stopSession()
		if (document && isRefusal(error)) {
			document.refused = codeOf(error)
			return announce()
		}
		failed()
	}

	const accept = (document: Document, remote: RemoteDocument) => {
		const { parse, merge = mergeValues } = document.definition
		const incoming = parse(remote.value)
		const before = document.value
		if (document.unsaved) {
			const merged = merge({
				base: document.base,
				local: document.value,
				remote: remote.value,
				prefer: document.base === undefined ? 'remote' : 'local',
			})
			document.value = parse(merged)
			document.unsaved = !sameValue(document.value, incoming)
			document.base = document.unsaved ? remote.value : undefined
		} else document.value = incoming
		if (sameValue(document.value, before)) document.value = before
		document.revision = remote.revision
		document.savedAt = remote.updatedAt
		document.refused = undefined
		document.generation += 1
		write(document)
		if (document.value !== before) notify(document, 'elsewhere')
		if (document.unsaved) push(document, 0)
	}

	const send = async (document: Document): Promise<void> => {
		if (!connected || !account || document.sending || !document.unsaved || document.refused) {
			return
		}
		const started = session
		const sent = document.value
		document.sending = true
		document.firstChangeAt = undefined
		try {
			const result = await transport.save({
				account,
				key: document.definition.key,
				baseRevision: document.revision,
				value: sent,
				device,
			})
			if (started !== session) return
			answered()
			if (result.outcome === 'conflict') {
				if (result.document) accept(document, result.document)
				else document.revision = 0
			} else {
				document.revision = result.document.revision
				document.savedAt = result.document.updatedAt
				document.generation += 1
				document.unsaved = document.value !== sent
				document.base = document.unsaved ? sent : undefined
				lastSavedAt = Date.now()
				write(document)
			}
		} catch (error) {
			if (started === session) handleFailure(document, error)
		} finally {
			document.sending = false
			if (started === session && document.unsaved && !failing && !document.pushTimer) {
				push(document, saveDelayMs)
			}
			announce()
		}
	}

	const push = (document: Document, delay: number) => {
		if (!connected || document.refused) return announce()
		const now = Date.now()
		document.firstChangeAt ??= now
		const latest = Math.max(0, document.firstChangeAt + LONGEST_WAIT_MS - now)
		clearTimeout(document.pushTimer)
		document.pushTimer = setTimeout(
			() => {
				document.pushTimer = undefined
				void send(document)
			},
			Math.min(delay, latest),
		)
		announce()
	}

	const change = (document: Document, next: unknown) => {
		if (Object.is(next, document.value)) return
		if (!document.unsaved) {
			document.base = document.revision > 0 ? document.value : undefined
			document.unsaved = true
		}
		document.value = next
		document.refused = undefined
		write(document)
		notify(document, 'here')
		if (!failing) push(document, saveDelayMs)
		else announce()
	}

	const compare = async (
		document: Document,
		remote: { revision: number; updatedAt: string } | undefined,
		owner: string,
		started: number,
	) => {
		const { key, fallback } = document.definition
		if (!remote) {
			document.revision = 0
			document.base = undefined
			document.unsaved ||= !sameValue(document.value, fallback)
			if (document.unsaved) push(document, 0)
			return
		}
		if (remote.revision === document.revision && remote.updatedAt === document.savedAt) {
			if (document.unsaved) push(document, 0)
			return
		}
		const { generation } = document
		const full = await transport.document(owner, key)
		if (started !== session || generation !== document.generation) return
		const serverWentBack = full.revision < document.revision
		if (serverWentBack && !document.unsaved) {
			document.base = full.value
			document.unsaved = true
		}
		accept(document, full)
	}

	const runRefresh = async () => {
		if (!connected || !account) return
		const started = session
		const owner = account
		const before = new Map([...documents].map(([key, item]) => [key, item.generation]))
		try {
			const overview = await transport.overview(owner)
			if (started !== session) return
			answered()
			saveDelayMs = overview.sync.saveDelaySeconds * 1000
			refreshMs = overview.sync.refreshSeconds * 1000
			for (const [key, document] of documents) {
				if (document.sending || before.get(key) !== document.generation) continue
				const remote = overview.documents.find((item) => item.key === key)
				await compare(document, remote, owner, started)
				if (started !== session) return
			}
		} catch (error) {
			if (started === session) handleFailure(undefined, error)
		} finally {
			announce()
		}
	}

	const refresh = (): Promise<void> => {
		refreshing ??= runRefresh().finally(() => {
			refreshing = undefined
		})
		return refreshing
	}

	const refreshSoon = () => {
		if (refreshQueued) return
		refreshQueued = true
		queueMicrotask(() => {
			void Promise.resolve(refreshing).then(() => {
				refreshQueued = false
				return refresh()
			})
		})
	}

	const switchTo = (next: string | null) => {
		writeNow()
		session += 1
		account = next
		lastSavedAt = undefined
		answered()
		for (const document of documents.values()) {
			load(document)
			notify(document, 'elsewhere')
		}
	}

	const connect = (next: string | null) => {
		if (next === null) {
			if (connected) stopSession()
			return
		}
		if (connected && next === account) return
		if (next !== account) {
			switchTo(next)
			local.setAccount(next)
		}
		connected = true
		refreshing = undefined
		announce()
		void refresh()
	}

	const flush = async (): Promise<boolean> => {
		writeNow()
		const waiting = [...documents.values()].filter((document) => document.unsaved)
		for (const document of waiting) clearTimeout(document.pushTimer)
		await Promise.all(waiting.map(send))
		return waiting.every((document) => !document.unsaved)
	}

	const leave = async () => {
		const leaving = account
		if (leaving === null) return
		const complete = await flush()
		switchTo(null)
		connected = false
		local.setAccount(null)
		if (complete) local.forget(leaving)
		announce()
	}

	const readOtherTab = (name: string | null) => {
		if (local.isAccountName(name)) {
			const next = local.account()
			if (next === account) return
			switchTo(next)
			connected = false
			announce()
			return
		}
		if (name === null) return
		const key = local.keyOf(account, name)
		const document = [...documents.values()].find((item) => item.definition.key === key)
		const record = document && local.read(account, document.definition.key)
		if (!document || !record) return
		const { parse, merge = mergeValues } = document.definition
		const before = document.value
		const incoming = parse(record.value)
		const pending = pendingWrites.has(document) && !sameValue(document.value, document.written)
		document.value = pending
			? parse(
					merge({
						base: document.written,
						local: document.value,
						remote: incoming,
						prefer: 'local',
					}),
				)
			: incoming
		document.written = incoming
		if (record.revision >= document.revision) {
			document.revision = record.revision
			document.savedAt = record.savedAt
			document.unsaved = (record.unsaved ?? false) || pending
			document.base = record.unsaved ? record.base : pending ? record.value : undefined
			document.generation += 1
		}
		if (!sameValue(document.value, before)) notify(document, 'elsewhere')
		else document.value = before
		announce()
	}

	const document = <Value>(definition: DocumentDefinition<Value>): DocumentStore<Value> => {
		const entry: Document = {
			definition,
			value: definition.fallback,
			revision: 0,
			savedAt: undefined,
			base: undefined,
			unsaved: false,
			written: undefined,
			sending: false,
			refused: undefined,
			generation: 0,
			pushTimer: undefined,
			firstChangeAt: undefined,
			listeners: new Set(),
		}
		documents.set(definition.key, entry)
		load(entry)
		if (connected) refreshSoon()
		const get = () => entry.value as Value
		return {
			key: definition.key,
			get,
			set: (next) => change(entry, next),
			update: (alter) => change(entry, alter(get())),
			reset: () => change(entry, definition.fallback),
			subscribe: (listener) => {
				entry.listeners.add(listener)
				return () => {
					entry.listeners.delete(listener)
				}
			},
		}
	}

	return {
		document,
		connect,
		leave,
		flush,
		refresh,
		writeNow,
		readOtherTab,
		retry: () => {
			for (const item of documents.values()) item.refused = undefined
			return refresh()
		},
		refreshEvery: () => refreshMs,
		networkChanged: announce,
		status: () => status,
		subscribeStatus: (listener: () => void) => {
			statusListeners.add(listener)
			return () => {
				statusListeners.delete(listener)
			}
		},
	}
}

export type WorkspaceSync = ReturnType<typeof createWorkspaceSync>
