import { describe, expect, it } from 'vitest'

import { formatBytes, prunedRows } from './storage-format'

describe('storage format', () => {
	it('picks the largest unit that keeps the value readable', () => {
		expect(formatBytes(512)).toBe('512 B')
		expect(formatBytes(1536)).toBe('1.5 KB')
		expect(formatBytes(250 * 1024 * 1024)).toBe('250 MB')
	})

	it('counts deleted rows without the cleared document texts', () => {
		expect(
			prunedRows({
				events: 1,
				observations: 2,
				documents: 3,
				documentBodies: 40,
				aiCalls: 4,
			}),
		).toBe(10)
	})
})
