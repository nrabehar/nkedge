import { FACTORS, type BiasSettings, type Factor } from '../api/fundamentals-api'

export type SettingsDraft = {
	weights: Partial<Record<Factor, string>>
	enforce: boolean
	minImportance: string
	beforeMinutes: string
	afterMinutes: string
	useAi: boolean
}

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

const numberOf = (text: string): number | undefined => {
	if (text.trim() === '') return undefined
	const value = Number(text)
	return Number.isFinite(value) ? value : undefined
}

export const settingsBody = (
	saved: BiasSettings,
	draft: SettingsDraft,
): Pick<BiasSettings, 'weights' | 'validation' | 'blackout' | 'tone'> | undefined => {
	const weights = { ...saved.weights }
	for (const factor of FACTORS) {
		const value = numberOf(draft.weights[factor] ?? '')
		if (value === undefined) return undefined
		weights[factor] = value
	}
	const minImportance = numberOf(draft.minImportance)
	const beforeMinutes = numberOf(draft.beforeMinutes)
	const afterMinutes = numberOf(draft.afterMinutes)
	if (minImportance === undefined || beforeMinutes === undefined || afterMinutes === undefined)
		return undefined
	return {
		weights,
		validation: { ...saved.validation, enforce: draft.enforce },
		blackout: { ...saved.blackout, minImportance, beforeMinutes, afterMinutes },
		tone: { ...saved.tone, useAi: draft.useAi },
	}
}
