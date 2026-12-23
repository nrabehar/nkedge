import { describe, expect, it } from 'vitest'

import { describeGrant } from './describe-grant'

describe('describeGrant', () => {
	it('names platform roles by their relation alone', () => {
		expect(describeGrant({ objectType: 'platform', relation: 'source_manager' })).toBe(
			'source manager',
		)
	})

	it('adds the object type for anything else', () => {
		expect(describeGrant({ objectType: 'library_family', relation: 'editor' })).toBe(
			'editor · library family',
		)
	})
})
