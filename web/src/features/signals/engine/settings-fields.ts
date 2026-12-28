import type { SignalSettings } from '../api/signals-api'

export type SettingKey = keyof SignalSettings

export type SettingField = { key: SettingKey; min: number; max: number; step: number }

export type SettingGroup = {
	key: 'history' | 'qualification' | 'live'
	fields: readonly SettingField[]
}

export const SETTING_GROUPS: readonly SettingGroup[] = [
	{
		key: 'history',
		fields: [
			{ key: 'minHistoryBars', min: 200, max: 1_000_000, step: 1 },
			{ key: 'maxQualificationBars', min: 500, max: 1_000_000, step: 1 },
			{ key: 'maxReplayBars', min: 200, max: 200_000, step: 1 },
			{ key: 'requalifyAfterBars', min: 1, max: 1_000_000, step: 1 },
		],
	},
	{
		key: 'qualification',
		fields: [
			{ key: 'folds', min: 2, max: 20, step: 1 },
			{ key: 'minTrades', min: 1, max: 100_000, step: 1 },
			{ key: 'minProfitFactor', min: 1, max: 100, step: 0.01 },
			{ key: 'minProfitableFoldShare', min: 0, max: 1, step: 0.01 },
			{ key: 'maxDrawdownPercent', min: 0.1, max: 100, step: 0.1 },
			{ key: 'acceptedLuckyPasses', min: 0.01, max: 1000, step: 0.01 },
		],
	},
	{
		key: 'live',
		fields: [
			{ key: 'liveWindow', min: 5, max: 10_000, step: 1 },
			{ key: 'liveMinTrades', min: 5, max: 10_000, step: 1 },
			{ key: 'suspendBelowProfitFactor', min: 0, max: 100, step: 0.01 },
			{ key: 'resumeAboveProfitFactor', min: 0, max: 100, step: 0.01 },
		],
	},
]

const SETTING_KEYS = SETTING_GROUPS.flatMap((group) => group.fields.map((field) => field.key))

export type SettingEdits = Partial<Record<SettingKey, string>>

export const settingsPatch = (
	saved: SignalSettings,
	edits: SettingEdits,
): Partial<SignalSettings> | undefined => {
	const patch: Partial<SignalSettings> = {}
	for (const key of SETTING_KEYS) {
		const text = edits[key]
		if (text === undefined) continue
		const value = Number(text)
		if (text.trim() === '' || !Number.isFinite(value)) return undefined
		if (value !== saved[key]) patch[key] = value
	}
	return patch
}
