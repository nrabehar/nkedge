import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { HttpError } from '$api/http-client'

import { createLocalCopy } from './local-copy'
import type { TextStorage } from './local-copy'
import type { RemoteDocument, SaveOutcome, SaveRequest } from './workspace-api'
import { createWorkspaceSync } from './workspace-sync'

type Item = { id: string; price: number }
type Drawings = { items: Item[] }

const EMPTY: Drawings = { items: [] }
const definition = {
	key: 'chart.drawings' as const,
	fallback: EMPTY,
	parse: (stored: unknown) => (stored as Drawings | null) ?? EMPTY,
	legacyKey: 'old-drawings',
}
const line = (id: string, price = 1): Item => ({ id, price })

const memory = (): TextStorage & { entries: Map<string, string> } => {
	const entries = new Map<string, string>()
	return {
		entries,
		getItem: (key) => entries.get(key) ?? null,
		setItem: (key, value) => void entries.set(key, value),
		removeItem: (key) => void entries.delete(key),
		key: (index) => [...entries.keys()][index] ?? null,
		get length() {
			return entries.size
		},
	}
}

const createServer = () => {
	const accounts = new Map<string, Map<string, RemoteDocument>>()
	const of = (account: string) => {
		const found = accounts.get(account) ?? new Map<string, RemoteDocument>()
		accounts.set(account, found)
		return found
	}
	let down: Error | undefined
	let clock = 0
	const check = () => {
		if (down) throw down
	}
	return {
		of,
		fail: (error: Error | undefined) => {
			down = error
		},
		transport: {
			overview: async (account: string) => {
				check()
				return {
					documents: [...of(account).values()],
					sync: { saveDelaySeconds: 1, refreshSeconds: 30 },
				}
			},
			document: async (account: string, key: string) => {
				check()
				const found = of(account).get(key)
				if (!found) throw new HttpError(404, {})
				return found
			},
			save: async (request: SaveRequest): Promise<SaveOutcome> => {
				check()
				const current = of(request.account).get(request.key)
				if ((current?.revision ?? 0) !== request.baseRevision) {
					return { outcome: 'conflict', document: current ?? null }
				}
				clock += 1
				const document = {
					key: request.key,
					value: request.value,
					revision: request.baseRevision + 1,
					bytes: 1,
					device: request.device,
					updatedAt: new Date(clock).toISOString(),
				}
				of(request.account).set(request.key, document)
				return { outcome: 'saved', document }
			},
		},
	}
}

const open = (server: ReturnType<typeof createServer>, storage = memory()) => {
	const sync = createWorkspaceSync({
		transport: server.transport,
		local: createLocalCopy(storage),
		device: 'Chrome on Linux',
	})
	return { sync, storage, drawings: sync.document(definition) }
}

const add = (item: Item) => (state: Drawings) => ({ items: [...state.items, item] })
const settle = (ms = 5000) => vi.advanceTimersByTimeAsync(ms)

describe('workspace sync', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('groups quick changes into one save and reports it', async () => {
		const server = createServer()
		const save = vi.spyOn(server.transport, 'save')
		const { sync, drawings } = open(server)
		sync.connect('user:1')
		await settle()
		drawings.update(add(line('a')))
		drawings.update(add(line('b')))
		expect(sync.status().state).toBe('saving')
		await settle()
		expect(save).toHaveBeenCalledTimes(1)
		expect(sync.status().state).toBe('saved')
		expect(server.of('user:1').get('chart.drawings')?.value).toEqual({
			items: [line('a'), line('b')],
		})
	})

	it('moves what this browser already had into the account', async () => {
		const server = createServer()
		const storage = memory()
		storage.setItem('old-drawings', JSON.stringify({ items: [line('old')] }))
		const { sync, drawings } = open(server, storage)
		expect(drawings.get().items).toEqual([line('old')])
		sync.connect('user:1')
		await settle()
		expect(server.of('user:1').get('chart.drawings')?.revision).toBe(1)
		expect(storage.getItem('old-drawings')).toBeNull()
	})

	it('joins a second device with its own old data', async () => {
		const server = createServer()
		const first = open(server)
		first.sync.connect('user:1')
		await settle()
		first.drawings.update(add(line('a')))
		await settle()
		const storage = memory()
		storage.setItem('old-drawings', JSON.stringify({ items: [line('old')] }))
		const second = open(server, storage)
		second.sync.connect('user:1')
		await settle()
		expect(second.drawings.get().items.map((item) => item.id)).toEqual(['a', 'old'])
		await first.sync.refresh()
		expect(first.drawings.get().items.map((item) => item.id)).toEqual(['a', 'old'])
	})

	it('merges changes made at the same time on two devices', async () => {
		const server = createServer()
		const one = open(server)
		const two = open(server)
		one.sync.connect('user:1')
		two.sync.connect('user:1')
		await settle()
		one.drawings.update(add(line('a')))
		await settle()
		await two.sync.refresh()
		const heard = vi.fn()
		one.drawings.subscribe(heard)
		one.drawings.update(add(line('b')))
		two.drawings.update(add(line('c')))
		await settle(20_000)
		await one.sync.refresh()
		await settle()
		await two.sync.refresh()
		expect(
			one.drawings
				.get()
				.items.map((item) => item.id)
				.toSorted(),
		).toEqual(['a', 'b', 'c'])
		expect(two.drawings.get()).toEqual(one.drawings.get())
		expect(one.sync.status().state).toBe('saved')
		expect(heard.mock.calls.map(([source]) => source)).toEqual(['here', 'elsewhere'])
	})

	it('keeps working offline and catches up after a reload', async () => {
		const server = createServer()
		const { sync, storage, drawings } = open(server)
		sync.connect('user:1')
		await settle()
		server.fail(new TypeError('network'))
		drawings.update(add(line('a')))
		await settle()
		expect(sync.status().state).toBe('offline')
		server.fail(undefined)
		const reopened = open(server, storage)
		expect(reopened.drawings.get().items).toEqual([line('a')])
		reopened.sync.connect('user:1')
		await settle()
		expect(server.of('user:1').get('chart.drawings')?.value).toEqual({ items: [line('a')] })
		await settle(120_000)
		expect(sync.status().state).toBe('saved')
	})

	it('never mixes two accounts of the same browser', async () => {
		const server = createServer()
		const { sync, drawings, storage } = open(server)
		sync.connect('user:1')
		await settle()
		drawings.update(add(line('mine')))
		await sync.leave()
		expect(drawings.get()).toEqual(EMPTY)
		expect([...storage.entries.keys()].filter((key) => key.includes('user:1'))).toEqual([])
		sync.connect('user:2')
		await settle()
		expect(drawings.get()).toEqual(EMPTY)
		expect(server.of('user:2').size).toBe(0)
		drawings.update(add(line('yours')))
		sync.connect('user:1')
		await settle()
		expect(drawings.get().items).toEqual([line('mine')])
		sync.connect('user:2')
		await settle()
		expect(server.of('user:2').get('chart.drawings')?.value).toEqual({ items: [line('yours')] })
	})

	it('says what was refused and tries again after a change', async () => {
		const server = createServer()
		const { sync, drawings } = open(server)
		sync.connect('user:1')
		await settle()
		server.fail(new HttpError(413, { code: 'workspace_full' }))
		drawings.update(add(line('a')))
		await settle()
		expect(sync.status()).toMatchObject({ state: 'refused', reason: 'workspace_full' })
		server.fail(undefined)
		drawings.update(add(line('b')))
		await settle()
		expect(sync.status().state).toBe('saved')
	})

	it('gives the newer copy back to a server restored from a backup', async () => {
		const server = createServer()
		const { sync, drawings } = open(server)
		sync.connect('user:1')
		await settle()
		drawings.update(add(line('a')))
		await settle()
		const backup = server.of('user:1').get('chart.drawings')!
		drawings.update(add(line('b')))
		await settle()
		server.of('user:1').set('chart.drawings', backup)
		await sync.refresh()
		await settle()
		expect(drawings.get().items).toHaveLength(2)
		expect(server.of('user:1').get('chart.drawings')?.value).toEqual(drawings.get())
	})

	it('follows a change made in another tab', async () => {
		const server = createServer()
		const { sync, storage, drawings } = open(server)
		const other = open(server, storage)
		sync.connect('user:1')
		await settle()
		other.sync.readOtherTab('nkedge-account')
		other.sync.connect('user:1')
		await settle()
		drawings.update(add(line('a')))
		await settle(300)
		other.sync.readOtherTab('nkedge:user:1:chart.drawings')
		expect(other.drawings.get().items).toEqual([line('a')])
		await settle()
		await other.sync.refresh()
		expect(other.sync.status().state).toBe('saved')
	})
})
