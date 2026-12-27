import type { ExpandNode, ExplainNode } from '../api/access-api'

export type RoleHeld = { objectType: string; relation: string }
export type Holder = { subject: string; roles: RoleHeld[] }

const roleOf = (label: string): RoleHeld | undefined => {
	const [object = '', relation] = label.split('#')
	const objectType = object.split(':')[0]
	return objectType && relation ? { objectType, relation } : undefined
}

const unique = (roles: readonly RoleHeld[]): RoleHeld[] => [
	...new Map(roles.map((role) => [`${role.objectType}#${role.relation}`, role])).values(),
]

const HELD = new Set(['direct', 'userset', 'wildcard'])

export const reasonsOf = (node: ExplainNode): RoleHeld[] => {
	if (!node.allowed) return []
	const role = node.kind === 'relation' ? roleOf(node.label) : undefined
	const held = node.children.some((child) => child.allowed && HELD.has(child.kind))
	const deeper = node.children.flatMap(reasonsOf)
	return unique(role && held ? [role, ...deeper] : deeper)
}

export const holdersOf = (node: ExpandNode): Holder[] => {
	const found = new Map<string, RoleHeld[]>()
	const walk = (item: ExpandNode, role: RoleHeld | undefined) => {
		const current = item.kind === 'relation' ? roleOf(item.label) : role
		if (item.kind === 'subject' && current) {
			found.set(item.label, unique([...(found.get(item.label) ?? []), current]))
		}
		for (const child of item.children) walk(child, current)
	}
	walk(node, undefined)
	return [...found].map(([subject, roles]) => ({ subject, roles }))
}

export const isPartial = (node: ExpandNode): boolean =>
	node.kind === 'truncated' || node.children.some(isPartial)
