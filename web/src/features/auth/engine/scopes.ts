import type { AccessModel } from '../api/schemas'

export const ALL_SCOPES = '*'

export interface ScopeGroup {
	type: string
	all: string
	scopes: { value: string; permission: string }[]
}

export const scopeGroups = (model: AccessModel): ScopeGroup[] =>
	model.definitions
		.filter((definition) => definition.permissions.length > 0)
		.map((definition) => ({
			type: definition.name,
			all: `${definition.name}:*`,
			scopes: definition.permissions.map((permission) => ({
				value: `${definition.name}:${permission}`,
				permission,
			})),
		}))

export const toggleScope = (
	selected: readonly string[],
	scope: string,
	group?: ScopeGroup,
): string[] => {
	if (scope === ALL_SCOPES) return selected.includes(ALL_SCOPES) ? [] : [ALL_SCOPES]
	const without = selected.filter((item) => item !== ALL_SCOPES)
	if (group && scope === group.all) {
		const members = new Set(group.scopes.map((item) => item.value))
		const rest = without.filter((item) => !members.has(item) && item !== group.all)
		return without.includes(group.all) ? rest : [...rest, group.all]
	}
	if (group && without.includes(group.all)) {
		return [
			...without.filter((item) => item !== group.all),
			...group.scopes.map((item) => item.value).filter((value) => value !== scope),
		]
	}
	return without.includes(scope) ? without.filter((item) => item !== scope) : [...without, scope]
}

export const scopeCovers = (selected: readonly string[], scope: string): boolean => {
	if (selected.includes(ALL_SCOPES) || selected.includes(scope)) return true
	const type = scope.split(':')[0]
	return selected.includes(`${type}:*`)
}
