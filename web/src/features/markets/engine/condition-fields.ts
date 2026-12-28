import { marketsCopy } from '../copy'
import {
	conditionSchema,
	PERIODS,
	RANGE_PERIODS,
	type Condition,
	type ConditionKind,
} from '../api/schemas'

const { fields: names, periods, words } = marketsCopy

type Option = { value: string; label: string }
export type ConditionField =
	| { key: string; label: string; options: readonly Option[] }
	| { key: string; label: string; unit: string; min: number; max: number; step: number }

export type Choices = { frames: readonly Option[]; types: readonly Option[] }

export type ConditionDraft = { kind: ConditionKind; values: Readonly<Record<string, string>> }

const option = (value: string, label: string): Option => ({ value, label })
const side = (up: string = words.up, down: string = words.down): ConditionField => ({
	key: 'side',
	label: names.side,
	options: [option('up', up), option('down', down)],
})
const percent = (label: string, max: number): ConditionField => ({
	key: 'percent',
	label,
	unit: '%',
	min: label === names.percent ? 0 : 0.01,
	max,
	step: 0.01,
})
const periodField = (list: readonly (keyof typeof periods)[]): ConditionField => ({
	key: 'period',
	label: names.period,
	options: list.map((period) => option(period, periods[period])),
})

export const fieldsOf = (kind: ConditionKind, choices: Choices): readonly ConditionField[] => {
	switch (kind) {
		case 'change':
			return [
				side(words.rose, words.fell),
				percent(names.percent, 1000),
				periodField(PERIODS),
			]
		case 'average':
			return [
				{
					key: 'side',
					label: names.side,
					options: [option('above', words.above), option('below', words.below)],
				},
				{
					key: 'days',
					label: names.days,
					options: ['20', '50', '200'].map((days) =>
						option(days, `${days} ${names.daysUnit}`),
					),
				},
			]
		case 'volatility':
			return [
				{
					key: 'level',
					label: names.level,
					options: [option('calm', words.calm), option('lively', words.lively)],
				},
			]
		case 'extreme':
			return [
				{
					key: 'edge',
					label: names.edge,
					options: [option('high', words.high), option('low', words.low)],
				},
				periodField(RANGE_PERIODS),
			]
		case 'breakout':
			return [side(words.newHigh, words.newLow)]
		case 'trend':
			return [
				{ key: 'resolution', label: names.resolution, options: choices.frames },
				{
					key: 'side',
					label: names.side,
					options: [
						option('up', words.up),
						option('down', words.down),
						option('flat', words.flat),
					],
				},
			]
		case 'agreement':
		case 'stretched':
			return [side()]
		case 'advice':
			return [
				side(words.buy, words.sell),
				{
					key: 'proven',
					label: names.proven,
					options: [option('false', names.anyProof), option('true', names.onlyProven)],
				},
			]
		case 'economy':
			return [side(words.pushesUp, words.pushesDown)]
		case 'release':
			return [
				{
					key: 'due',
					label: names.due,
					options: [option('true', words.due), option('false', words.clear)],
				},
				{
					key: 'hours',
					label: names.hours,
					unit: names.hoursUnit,
					min: 1,
					max: 168,
					step: 1,
				},
			]
		case 'streak':
			return [
				side(words.rose, words.fell),
				{
					key: 'days',
					label: names.streak,
					unit: names.daysUnit,
					min: 2,
					max: 30,
					step: 1,
				},
			]
		case 'level':
			return [
				{
					key: 'edge',
					label: names.edge,
					options: [option('floor', words.floor), option('ceiling', words.ceiling)],
				},
				percent(names.within, 20),
			]
		case 'open':
			return []
		case 'type':
			return [{ key: 'types', label: names.types, options: choices.types }]
	}
}

const START: Readonly<Record<string, string>> = { percent: '1', hours: '24', days: '3' }

export const newDraft = (kind: ConditionKind, choices: Choices): ConditionDraft => ({
	kind,
	values: Object.fromEntries(
		fieldsOf(kind, choices).map((field) => [
			field.key,
			'options' in field ? (field.options[0]?.value ?? '') : (START[field.key] ?? ''),
		]),
	),
})

export const draftOf = ({ kind, ...values }: Condition): ConditionDraft => ({
	kind,
	values: Object.fromEntries(
		Object.entries(values).map(([key, value]) => [
			key,
			Array.isArray(value) ? value.join(',') : String(value),
		]),
	),
})

const NUMBERS: ReadonlySet<string> = new Set(['percent', 'hours', 'days'])
const FLAGS: ReadonlySet<string> = new Set(['proven', 'due'])

const typed = (key: string, text: string): unknown => {
	if (NUMBERS.has(key)) return text.trim() === '' ? undefined : Number(text)
	if (FLAGS.has(key)) return text === 'true'
	return key === 'types' ? text.split(',').filter(Boolean) : text
}

export const conditionOf = ({ kind, values }: ConditionDraft): Condition | undefined =>
	conditionSchema.safeParse({
		kind,
		...Object.fromEntries(Object.entries(values).map(([key, text]) => [key, typed(key, text)])),
	}).data
