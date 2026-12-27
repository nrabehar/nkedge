import { describe, expect, it } from 'vitest'

import { describeGrant } from './describe-grant'

describe('describeGrant', () => {
	it('says what a platform role lets someone do', () => {
		expect(describeGrant({ objectType: 'platform', relation: 'source_manager' })).toBe(
			'Manage price sources',
		)
	})

	it('names the kind of thing for anything else', () => {
		expect(describeGrant({ objectType: 'library_family', relation: 'editor' })).toBe(
			'Script folder: Edit it',
		)
	})

	it('stays readable for a role it does not know yet', () => {
		expect(describeGrant({ objectType: 'platform', relation: 'night_operator' })).toBe(
			'Night operator',
		)
	})
})
