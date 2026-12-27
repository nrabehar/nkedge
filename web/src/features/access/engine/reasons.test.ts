import { describe, expect, it } from 'vitest'

import { holdersOf, isPartial, reasonsOf } from './reasons'

const role = (relation: string) => ({ objectType: 'platform', relation })

describe('reasonsOf', () => {
	it('keeps only the roles that really give the access', () => {
		expect(
			reasonsOf({
				kind: 'permission',
				label: 'platform:root#use_signals',
				allowed: true,
				children: [
					{
						kind: 'relation',
						label: 'platform:root#owner',
						allowed: false,
						children: [],
					},
					{
						kind: 'relation',
						label: 'platform:root#member',
						allowed: true,
						children: [
							{ kind: 'direct', label: 'user:1', allowed: true, children: [] },
						],
					},
				],
			}),
		).toEqual([role('member')])
	})

	it('has nothing to say when the access is refused', () => {
		expect(reasonsOf({ kind: 'permission', label: 'x', allowed: false, children: [] })).toEqual(
			[],
		)
	})
})

describe('holdersOf', () => {
	const subject = { kind: 'subject' as const, label: 'user:1', children: [] }

	it('lists each holder once with every role', () => {
		const node = {
			kind: 'permission' as const,
			label: 'platform:root#use_signals',
			children: [
				{ kind: 'relation' as const, label: 'platform:root#owner', children: [subject] },
				{ kind: 'relation' as const, label: 'platform:root#member', children: [subject] },
			],
		}
		expect(holdersOf(node)).toEqual([
			{ subject: 'user:1', roles: [role('owner'), role('member')] },
		])
		expect(isPartial(node)).toBe(false)
	})
})
