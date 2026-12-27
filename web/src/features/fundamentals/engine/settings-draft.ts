import { FACTORS, type BiasSettings, type Factor } from '../api/fundamentals-api'

export type SettingsDraft = {
	weights: Partial<Record<Factor, string>>
	enforce: boolean
	minImportance: string
	beforeMinutes: string
	afterMinutes: string
	useAi: boolean
}

export type Limit = { min: number; max: number; whole: boolean }

export const WEIGHT_LIMIT: Limit = { min: 0, max: 5, whole: false }
export const MINUTES_LIMIT: Limit = { min: 0, max: 240, whole: true }

export const draftOf = (settings: BiasSettings): SettingsDraft => ({
	weights: Object.fromEntries(
		FACTORS.map((factor) => [factor, String(settings.weights[factor])]),
	),
	enforce: settings.validation.enforce,
	minImportance: String(settings.blackout.minImportance),
	beforeMinutes: String(settings.blackout.beforeMinutes),
	afterMinutes: String(settings.blackout.afterMinutes),
	useAi: settings.tone.useAi,
})

const numberOf = (text: string, limit: Limit): number | undefined => {
	if (text.trim() === '') return undefined
	const value = Number(text)
	if (!Number.isFinite(value) || value < limit.min || value > limit.max) return undefined
	if (limit.whole && !Number.isInteger(value)) return undefined
	return value
}

export type DraftField = Factor | 'beforeMinutes' | 'afterMinutes'

export const invalidFields = (draft: SettingsDraft): DraftField[] => [
	...FACTORS.filter(
		(factor) => numberOf(draft.weights[factor] ?? '', WEIGHT_LIMIT) === undefined,
	),
	...(['beforeMinutes', 'afterMinutes'] as const).filter(
		(field) => numberOf(draft[field], MINUTES_LIMIT) === undefined,
	),
]

export const changedCount = (initial: SettingsDraft, draft: SettingsDraft): number =>
	FACTORS.filter((factor) => initial.weights[factor] !== draft.weights[factor]).length +
	(['enforce', 'minImportance', 'beforeMinutes', 'afterMinutes', 'useAi'] as const).filter(
		(field) => initial[field] !== draft[field],
	).length

export const settingsBody = (
	saved: BiasSettings,
	draft: SettingsDraft,
): Pick<BiasSettings, 'weights' | 'validation' | 'blackout' | 'tone'> | undefined => {
	const weights = { ...saved.weights }
	for (const factor of FACTORS) {
		const value = numberOf(draft.weights[factor] ?? '', WEIGHT_LIMIT)
		if (value === undefined) return undefined
		weights[factor] = value
	}
	const minImportance = Number(draft.minImportance)
	const beforeMinutes = numberOf(draft.beforeMinutes, MINUTES_LIMIT)
	const afterMinutes = numberOf(draft.afterMinutes, MINUTES_LIMIT)
	if (beforeMinutes === undefined || afterMinutes === undefined) return undefined
	return {
		weights,
		validation: { ...saved.validation, enforce: draft.enforce },
		blackout: { ...saved.blackout, minImportance, beforeMinutes, afterMinutes },
		tone: { ...saved.tone, useAi: draft.useAi },
	}
}
