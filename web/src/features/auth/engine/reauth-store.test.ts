import { describe, expect, it } from 'vitest'

import { reauthStore } from './reauth-store'

describe('reauthStore', () => {
	it('shares one prompt between concurrent requests', async () => {
		const first = reauthStore.request()
		const second = reauthStore.request()
		expect(reauthStore.isOpen()).toBe(true)
		reauthStore.settle(true)
		await expect(first).resolves.toBe(true)
		await expect(second).resolves.toBe(true)
		expect(reauthStore.isOpen()).toBe(false)
	})

	it('reports a cancelled prompt', async () => {
		const request = reauthStore.request()
		reauthStore.settle(false)
		await expect(request).resolves.toBe(false)
	})
})
