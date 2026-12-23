import { describe, expect, it } from 'vitest'

import type { AccessModel } from '../api/schemas'
import { ALL_SCOPES, scopeCovers, scopeGroups, toggleScope } from './scopes'

const model: AccessModel = {
	platformId: 'root',
	definitions: [
		{ name: 'user', relations: [], permissions: [] },
		{ name: 'instrument', relations: [], permissions: ['view', 'manage'] },
	],
}

describe('scopes', () => {
	const [instrument] = scopeGroups(model)

	it('builds groups from the model and skips types without permissions', () => {
		expect(scopeGroups(model).map((group) => group.type)).toEqual(['instrument'])
		expect(instrument?.scopes.map((scope) => scope.value)).toEqual([
			'instrument:view',
			'instrument:manage',
		])
	})

	it('treats everything as exclusive', () => {
		expect(toggleScope(['instrument:view'], ALL_SCOPES)).toEqual([ALL_SCOPES])
		expect(toggleScope([ALL_SCOPES], 'instrument:view', instrument)).toEqual([
			'instrument:view',
		])
	})

	it('folds a type wildcard over its permissions', () => {
		const all = toggleScope(['instrument:view'], 'instrument:*', instrument)
		expect(all).toEqual(['instrument:*'])
		expect(scopeCovers(all, 'instrument:manage')).toBe(true)
		expect(toggleScope(all, 'instrument:view', instrument)).toEqual(['instrument:manage'])
	})
})
