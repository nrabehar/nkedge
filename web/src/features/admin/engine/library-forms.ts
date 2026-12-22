import type { Labels, Seed } from '../api/library-admin-api'

export const LABEL_LANGUAGES = ['en', 'fr'] as const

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

export const cleanLabels = (labels: Labels): Labels =>
	Object.fromEntries(
		Object.entries(labels).flatMap(([language, text]) =>
			text.trim() === '' ? [] : [[language, text.trim()]],
		),
	)

export const parseSeed = (text: string): Seed | null | undefined => {
	if (text.trim() === '') return null
	try {
		const parsed: unknown = JSON.parse(text)
		if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
		const seed: Seed = {}
		for (const [name, value] of Object.entries(parsed)) {
			if (typeof value !== 'object' || value === null) return undefined
			const bars: unknown = Reflect.get(value, 'bars')
			const price: unknown = Reflect.get(value, 'price')
			if (typeof bars !== 'number' || typeof price !== 'number') return undefined
			seed[name] = { bars, price }
		}
		return seed
	} catch {
		return undefined
	}
}

export const seedText = (seed: Seed | null): string =>
	seed === null ? '' : JSON.stringify(seed, null, 2)
