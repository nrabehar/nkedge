import { describe, expect, it } from 'vitest'

import { type AccessModel } from '#/auth'
import {
	grantableTypes,
	membershipRelation,
	parseSubject,
	receiversFor,
	relationsFor,
	subjectTypes,
	typesFor,
} from './model'

const model: AccessModel = {
	platformId: 'root',
	definitions: [
		{
			name: 'user',
			relations: [{ name: 'self', subjects: ['user'], derived: true, grantedBy: null }],
			permissions: ['view'],
		},
		{
			name: 'group',
			relations: [
				{
					name: 'member',
					subjects: ['user', 'service_account', 'group#member'],
					derived: false,
					grantedBy: 'grant_member',
				},
			],
			permissions: ['view'],
		},
		{
			name: 'platform',
			relations: [
				{ name: 'owner', subjects: ['user'], derived: false, grantedBy: 'grant_owner' },
				{
					name: 'member',
					subjects: ['user', 'user:*', 'group#member'],
					derived: false,
					grantedBy: 'grant',
				},
			],
			permissions: ['use_market'],
		},
	],
}

const receiverKeys = (type?: string, relation?: string) =>
	receiversFor(model, type, relation).map((option) => option.key)

describe('model helpers', () => {
	it('reads subject references', () => {
		expect(parseSubject('user:*')).toMatchObject({ type: 'user', wildcard: true })
		expect(parseSubject('group#member')).toMatchObject({
			type: 'group',
			relation: 'member',
			wildcard: false,
		})
	})

	it('only offers relations that are not derived', () => {
		expect(grantableTypes(model)).toEqual(['group', 'platform'])
	})

	it('narrows roles to those a fixed subject can hold', () => {
		const group = { type: 'group', relation: 'member' }
		expect(relationsFor(model, 'platform', group).map((relation) => relation.name)).toEqual([
			'member',
		])
		expect(typesFor(model, { type: 'service_account', relation: '' })).toEqual(['group'])
	})

	it('finds the relation other grants refer to as membership', () => {
		expect(membershipRelation(model, 'group')).toBe('member')
		expect(membershipRelation(model, 'platform')).toBeUndefined()
	})

	it('lists every concrete subject type', () => {
		expect(subjectTypes(model)).toEqual(['user', 'service_account', 'group'])
	})

	it('lists who can receive access, everyone included only where it is allowed', () => {
		expect(receiverKeys()).toEqual(['user', 'service_account', 'group#member', 'user:*'])
		expect(receiverKeys('platform', 'owner')).toEqual(['user'])
	})

	it('offers everyone only the roles open to everyone', () => {
		const everyone = { type: 'user', relation: '', wildcard: true }
		expect(relationsFor(model, 'platform', everyone).map((item) => item.name)).toEqual([
			'member',
		])
		expect(typesFor(model, everyone)).toEqual(['platform'])
	})
})
