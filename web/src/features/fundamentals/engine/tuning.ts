import type { NumberField } from '$/number-draft'

import type { BiasSettings } from '../api/fundamentals-api'

export const TUNING = [
	{
		key: 'surprise',
		fields: [
			{ key: 'surprise.lookbackHours', min: 1, max: 2160 },
			{ key: 'surprise.halfLifeHours', min: 1, max: 720, step: 0.5 },
			{ key: 'surprise.minSamples', min: 3, max: 200 },
			{ key: 'surprise.clip', min: 0.5, max: 10, step: 0.1 },
			{ key: 'surprise.scale', min: 0.1, max: 20, step: 0.1 },
		],
	},
	{
		key: 'rates',
		fields: [
			{ key: 'rates.horizonDays', min: 1, max: 365 },
			{ key: 'rates.scaleBp', min: 1, max: 500 },
		],
	},
	{
		key: 'expectations',
		fields: [
			{ key: 'expectations.scaleBp', min: 1, max: 500 },
			{ key: 'expectations.maxAgeHours', min: 1, max: 720 },
		],
	},
	{
		key: 'risk',
		fields: [{ key: 'risk.lookbackDays', min: 20, max: 3650 }],
	},
	{
		key: 'geo',
		fields: [
			{ key: 'geo.lookbackDays', min: 60, max: 3650 },
			{ key: 'geo.smoothingDays', min: 1, max: 60 },
		],
	},
	{
		key: 'positioning',
		fields: [
			{ key: 'positioning.lookbackWeeks', min: 26, max: 520 },
			{ key: 'positioning.extreme', min: 1, max: 40 },
		],
	},
	{
		key: 'funding',
		fields: [
			{ key: 'funding.lookbackDays', min: 30, max: 1825 },
			{ key: 'funding.smoothingHours', min: 1, max: 168 },
			{ key: 'funding.extreme', min: 1, max: 40 },
		],
	},
	{
		key: 'anticipation',
		fields: [{ key: 'anticipation.horizonHours', min: 1, max: 720 }],
	},
	{
		key: 'tone',
		fields: [
			{ key: 'tone.lookbackDays', min: 1, max: 365 },
			{ key: 'tone.halfLifeDays', min: 0.5, max: 180, step: 0.5 },
			{ key: 'tone.bodiesPerRun', min: 0, max: 100 },
			{ key: 'tone.aiPerRun', min: 0, max: 100 },
		],
	},
	{
		key: 'validation',
		fields: [
			{ key: 'validation.lookbackDays', min: 30, max: 3650 },
			{ key: 'validation.minSamples', min: 30, max: 1000000 },
			{ key: 'validation.minIc', min: 0, max: 0.5, step: 0.005 },
			{ key: 'validation.minTStat', min: 0, max: 10, step: 0.1 },
			{ key: 'validation.folds', min: 2, max: 12 },
			{ key: 'validation.minPositiveFolds', min: 1, max: 12 },
			{ key: 'validation.everyHours', min: 1, max: 168 },
		],
	},
] as const satisfies readonly { key: keyof BiasSettings; fields: readonly NumberField[] }[]

export type TuningKey = (typeof TUNING)[number]['fields'][number]['key']

export const TUNING_FIELDS: readonly NumberField<TuningKey>[] = TUNING.flatMap(
	(group): readonly NumberField<TuningKey>[] => group.fields,
)

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

const sectionOf = (settings: BiasSettings, key: string): Record<string, unknown> => {
	const section = Object.entries(settings).find(([name]) => name === key)?.[1]
	return isRecord(section) ? section : {}
}

export const tuningDraftOf = (settings: BiasSettings): Record<string, string> =>
	Object.fromEntries(
		TUNING_FIELDS.map(({ key }) => {
			const [section = '', field = ''] = key.split('.')
			const value = sectionOf(settings, section)[field]
			return [key, typeof value === 'number' ? String(value) : '']
		}),
	)

export const tuningBody = (
	settings: BiasSettings,
	values: Readonly<Record<string, number>>,
): Partial<BiasSettings> =>
	Object.fromEntries(
		TUNING.map((group) => [
			group.key,
			{
				...sectionOf(settings, group.key),
				...Object.fromEntries(
					group.fields.map(({ key }) => [key.slice(group.key.length + 1), values[key]]),
				),
			},
		]),
	)
