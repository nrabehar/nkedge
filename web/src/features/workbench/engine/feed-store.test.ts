import { beforeEach, describe, expect, it, vi } from 'vitest'

const rowsFor = [{ time: 1000, values: { rate: 2 } }]

vi.mock('../api/feed-api', () => ({ fetchFeed: vi.fn(() => Promise.resolve(rowsFor)) }))

const load = async () => {
	vi.resetModules()
	return import('./feed-store')
}

const stubBrowser = (answer: boolean) => {
	const saved = new Map<string, string>()
	const confirm = vi.fn(() => answer)
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => saved.get(key) ?? null,
		setItem: (key: string, value: string) => saved.set(key, value),
	})
	vi.stubGlobal('window', { confirm })
	return confirm
}

describe('feed store', () => {
	beforeEach(() => {
		vi.unstubAllGlobals()
	})

	it('asks once per host, then loads the rows', async () => {
		const confirm = stubBrowser(true)
		const store = await load()
		store.requestFeeds(['https://data.example.com/a.json', 'https://data.example.com/b.json'])
		await vi.waitFor(() => {
			expect(Object.keys(store.feedRows())).toHaveLength(2)
		})
		expect(confirm).toHaveBeenCalledTimes(1)
		expect(store.feedRows()['https://data.example.com/a.json']).toEqual(rowsFor)
	})

	it('downloads nothing when the host is refused', async () => {
		stubBrowser(false)
		const store = await load()
		store.requestFeeds(['https://data.example.com/a.json'])
		await Promise.resolve()
		expect(store.feedRows()).toEqual({})
	})
})
