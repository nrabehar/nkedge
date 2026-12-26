import { describe, expect, it } from 'vitest'

import { countStatuses, statusMix } from './status-mix'

describe('statusMix', () => {
	it('gives each present status its share in a fixed order', () => {
		expect(statusMix({ live: 1, rejected: 3 })).toEqual([
			{ status: 'rejected', count: 3, share: 0.75 },
			{ status: 'live', count: 1, share: 0.25 },
		])
	})

	it('is empty without tracks', () => {
		expect(statusMix({})).toEqual([])
	})

	it('counts statuses', () => {
		expect(countStatuses(['live', 'live', 'failed'])).toEqual({ live: 2, failed: 1 })
	})
})
