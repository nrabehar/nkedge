import { expect, it } from 'vitest'

import { proofCounts } from './proof-counts'

it('counts how far the rules have come', () => {
	const tracks = (
		['rejected', 'trial', 'live', 'suspended', 'qualifying', 'waiting'] as const
	).map((status) => ({ status }))
	expect(proofCounts(tracks)).toEqual({ tested: 4, trial: 1, proven: 1 })
})
