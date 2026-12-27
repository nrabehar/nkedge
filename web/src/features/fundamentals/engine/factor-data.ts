import { z } from 'zod'

import type { BiasSettings } from '../api/fundamentals-api'
import { phrasesOf } from './phrases'

type Row = Readonly<Record<string, string>>

const havensSchema = z.record(z.string(), z.number())
const dataSchema = z.object({
	surprise: z
		.object({ inversePatterns: z.array(z.string()), importanceWeights: z.array(z.number()) })
		.loose(),
	rates: z.object({ refs: z.array(z.string()) }).loose(),
	risk: z
		.object({
			refs: z.array(z.string()),
			curves: z.array(z.object({ front: z.string(), back: z.string() })),
			havens: havensSchema,
		})
		.loose(),
	geo: z.object({ refs: z.array(z.string()), havens: havensSchema }).loose(),
	anticipation: z
		.object({
			maps: z.array(
				z.object({
					pattern: z.string(),
					ref: z.string(),
					scale: z.number(),
					sign: z.number(),
				}),
			),
		})
		.loose(),
	tone: z.object({ kindWeights: z.record(z.string(), z.number()) }).loose(),
	aliases: z.record(z.string(), z.object({ base: z.string(), quote: z.string() })),
})

export const REF_FACTORS = ['rates', 'risk', 'geo'] as const
export type RefFactor = (typeof REF_FACTORS)[number]

export const ROW_LISTS = [
	'riskHavens',
	'riskCurves',
	'geoHavens',
	'importance',
	'kinds',
	'maps',
	'aliases',
] as const
export type RowList = (typeof ROW_LISTS)[number]

export type FactorDataDraft = {
	refs: Record<RefFactor, string[]>
	rows: Record<RowList, Row[]>
	inverse: string
}

const weightRows = (weights: Readonly<Record<string, number>>): Row[] =>
	Object.entries(weights).map(([key, weight]) => ({ key, weight: String(weight) }))

export const factorDataOf = (settings: BiasSettings): FactorDataDraft => {
	const data = dataSchema.parse(settings)
	return {
		refs: { rates: data.rates.refs, risk: data.risk.refs, geo: data.geo.refs },
		rows: {
			riskHavens: weightRows(data.risk.havens),
			riskCurves: data.risk.curves.map((curve) => ({ ...curve })),
			geoHavens: weightRows(data.geo.havens),
			importance: data.surprise.importanceWeights.map((weight, level) => ({
				key: String(level),
				weight: String(weight),
			})),
			kinds: weightRows(data.tone.kindWeights),
			maps: data.anticipation.maps.map((map) => ({
				pattern: map.pattern,
				ref: map.ref,
				scale: String(map.scale),
				sign: String(map.sign),
			})),
			aliases: Object.entries(data.aliases).map(([symbol, pair]) => ({ symbol, ...pair })),
		},
		inverse: data.surprise.inversePatterns.join('\n'),
	}
}

const within = (text: string | undefined, min: number, max: number): boolean => {
	const value = Number(text)
	return text !== undefined && text.trim() !== '' && value >= min && value <= max
}

const sized = (text: string | undefined, min: number, max: number): boolean => {
	const length = (text ?? '').trim().length
	return length >= min && length <= max
}

const isPattern = (text: string): boolean => {
	try {
		return Boolean(new RegExp(text, 'i'))
	} catch {
		return false
	}
}

const VALID: Record<RowList, (row: Row) => boolean> = {
	riskHavens: (row) => sized(row.key, 2, 12) && within(row.weight, -2, 2),
	riskCurves: (row) =>
		sized(row.front, 3, 200) && sized(row.back, 3, 200) && row.front !== row.back,
	geoHavens: (row) => sized(row.key, 2, 12) && within(row.weight, -2, 2),
	importance: (row) => within(row.weight, 0, 1),
	kinds: (row) => within(row.weight, 0, 2),
	maps: (row) =>
		sized(row.pattern, 2, 120) &&
		isPattern(row.pattern ?? '') &&
		sized(row.ref, 3, 200) &&
		within(row.scale, 0.01, 10),
	aliases: (row) => sized(row.symbol, 1, 40) && sized(row.base, 2, 12) && sized(row.quote, 2, 12),
}

const KEY: Partial<Record<RowList, string>> = {
	riskHavens: 'key',
	geoHavens: 'key',
	kinds: 'key',
	aliases: 'symbol',
}

const code = (text: string | undefined): string => (text ?? '').trim().toUpperCase()

export const invalidRows = (list: RowList, rows: readonly Row[]): ReadonlySet<number> => {
	const key = KEY[list]
	const seen = new Set<string>()
	const invalid = new Set<number>()
	for (const [index, row] of rows.entries()) {
		const name = key ? code(row[key]) : String(index)
		if (!VALID[list](row) || seen.has(name)) invalid.add(index)
		seen.add(name)
	}
	return invalid
}

const weightsOf = (
	rows: readonly Row[],
	name: (text: string | undefined) => string,
): Record<string, number> =>
	Object.fromEntries(rows.map((row) => [name(row.key), Number(row.weight)]))

export const factorDataBody = (
	settings: BiasSettings,
	{ refs, rows, inverse }: FactorDataDraft,
): Partial<BiasSettings> | undefined => {
	if (ROW_LISTS.some((list) => invalidRows(list, rows[list]).size > 0)) return undefined
	const data = dataSchema.parse(settings)
	const body = {
		surprise: {
			...data.surprise,
			inversePatterns: phrasesOf(inverse),
			importanceWeights: rows.importance.map((row) => Number(row.weight)),
		},
		rates: { ...data.rates, refs: refs.rates },
		risk: {
			...data.risk,
			refs: refs.risk,
			curves: rows.riskCurves.map((row) => ({
				front: row.front ?? '',
				back: row.back ?? '',
			})),
			havens: weightsOf(rows.riskHavens, code),
		},
		geo: { ...data.geo, refs: refs.geo, havens: weightsOf(rows.geoHavens, code) },
		anticipation: {
			...data.anticipation,
			maps: rows.maps.map((row) => ({
				pattern: (row.pattern ?? '').trim(),
				ref: row.ref ?? '',
				scale: Number(row.scale),
				sign: Number(row.sign),
			})),
		},
		aliases: Object.fromEntries(
			rows.aliases.map((row) => [
				code(row.symbol),
				{ base: code(row.base), quote: code(row.quote) },
			]),
		),
		tone: {
			...settings.tone,
			kindWeights: weightsOf(rows.kinds, (text) => text ?? ''),
		},
	}
	return body
}
