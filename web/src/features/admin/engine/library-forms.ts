import type { Seed } from '../api/library-admin-api'

export const SCRIPT_KINDS = ['indicator', 'tool', 'strategy', 'library'] as const

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const slugify = (text: string): string =>
	text
		.normalize('NFD')
		.replaceAll(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replaceAll(/[^a-z0-9]+/g, '-')
		.replaceAll(/^-+|-+$/g, '')

export const isSlug = (value: string): boolean => SLUG.test(value)

export const withOffset = (seed: Seed, name: string, offset: Seed[string]): Seed => {
	const { [name]: _removed, ...rest } = seed
	return offset.bars === 0 && offset.price === 0 ? rest : { ...rest, [name]: offset }
}

export const seedFor = (seed: Seed, anchors: readonly string[]): Seed | null => {
	const kept = Object.fromEntries(
		Object.entries(seed).filter(([name]) => anchors.slice(1).includes(name)),
	)
	return Object.keys(kept).length === 0 ? null : kept
}
