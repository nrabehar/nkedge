import type { MacroSettings, RetentionPatch, StoredTable } from '../api/fundamentals-api'

export type RetentionField = keyof RetentionPatch
export type RetentionReason = 'gate' | 'documents' | 'short'

export type RetentionRule = {
	field: RetentionField
	min: number
	max: number
	optional: boolean
	reason: RetentionReason
}

const MAX_DAYS = 36_500
const DAY_MS = 86_400_000

export const RETENTION_RULES: Partial<Record<StoredTable, RetentionRule>> = {
	events: {
		field: 'eventsRetentionDays',
		min: 400,
		max: MAX_DAYS,
		optional: true,
		reason: 'gate',
	},
	observations: {
		field: 'observationsRetentionDays',
		min: 400,
		max: MAX_DAYS,
		optional: true,
		reason: 'gate',
	},
	documents: {
		field: 'documentsRetentionDays',
		min: 90,
		max: MAX_DAYS,
		optional: true,
		reason: 'documents',
	},
	aiCalls: { field: 'aiCallsRetentionDays', min: 7, max: 3650, optional: false, reason: 'short' },
}

export const BODY_RULE: RetentionRule = {
	field: 'documentBodyDays',
	min: 7,
	max: 3650,
	optional: false,
	reason: 'short',
}

const ALL_RULES = [...Object.values(RETENTION_RULES), BODY_RULE]

export type RetentionDraft = Record<RetentionField, string>

export const retentionDraftOf = (settings: MacroSettings): RetentionDraft => ({
	eventsRetentionDays:
		settings.eventsRetentionDays === null ? '' : String(settings.eventsRetentionDays),
	observationsRetentionDays:
		settings.observationsRetentionDays === null
			? ''
			: String(settings.observationsRetentionDays),
	documentsRetentionDays:
		settings.documentsRetentionDays === null ? '' : String(settings.documentsRetentionDays),
	documentBodyDays: String(settings.documentBodyDays),
	aiCallsRetentionDays: String(settings.aiCallsRetentionDays),
})

const daysOf = (text: string, rule: RetentionRule): number | null | undefined => {
	if (text.trim() === '') return rule.optional ? null : undefined
	const value = Number(text)
	return Number.isInteger(value) && value >= rule.min && value <= rule.max ? value : undefined
}

export const retentionInvalid = (draft: RetentionDraft, rule: RetentionRule): boolean =>
	daysOf(draft[rule.field], rule) === undefined

export const retentionBody = (
	saved: RetentionDraft,
	draft: RetentionDraft,
): RetentionPatch | undefined => {
	const body: Record<string, number | null> = {}
	for (const rule of ALL_RULES) {
		if (saved[rule.field] === draft[rule.field]) continue
		const days = daysOf(draft[rule.field], rule)
		if (days === undefined) return undefined
		body[rule.field] = days
	}
	return body
}

export const retentionChanges = (saved: RetentionDraft, draft: RetentionDraft): number =>
	ALL_RULES.filter((rule) => saved[rule.field] !== draft[rule.field]).length

export const cutoffDate = (days: string, now: number): Date | null => {
	const value = Number(days)
	if (days.trim() === '' || !Number.isInteger(value) || value <= 0) return null
	return new Date(now - value * DAY_MS)
}
