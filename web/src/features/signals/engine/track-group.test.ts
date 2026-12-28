import { describe, expect, it } from 'vitest'

import { groupCounts } from './track-group'

describe('groupCounts', () => {
	it('keeps a normal refusal apart from a failure that needs someone', () => {
		expect(
			groupCounts([
				{ status: 'live' },
				{ status: 'trial' },
				{ status: 'waiting' },
				{ status: 'qualifying' },
				{ status: 'rejected' },
				{ status: 'failed' },
				{ status: 'suspended' },
			]),
		).toEqual({ publishing: 1, trial: 1, testing: 2, stopped: 1, attention: 2 })
	})
})
