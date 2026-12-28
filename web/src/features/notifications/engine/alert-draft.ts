import type {
	AlertCondition,
	AlertKind,
	AlertTrigger,
	ConditionOf,
	NewAlert,
	PriceDirection,
	PriceSide,
	ServerAlert,
} from '../api/alerts-api'

import { firstRule, splitRule, withRule } from './line-rule'
import type { LineRule, LineSet } from './line-rule'
import { REPEATS_BY_KIND, usesBars } from './words'

export type IndicatorChoice = {
	key: string
	name: string
	titles: readonly string[]
	lines?: LineSet | undefined
	hint?: string
	condition: ConditionOf<'indicator'>
}

export type EndChoice = 'never' | 'date'

export type AlertDraft = {
	kind: AlertKind
	name: string
	instrumentId: string
	resolution: string
	level: string
	priceDirection: PriceDirection
	side: PriceSide
	percent: string
	moveMinutes: string
	moveDirection: ConditionOf<'move'>['direction']
	indicator: ConditionOf<'indicator'> | undefined
	rule: LineRule | undefined
	events: ConditionOf<'signal'>['events']
	signalSide: ConditionOf<'signal'>['side']
	leadMinutes: string
	minImportance: string
	subjects: readonly string[]
	turns: ConditionOf<'bias'>['turns']
	strength: string
	silentMinutes: string
	list: Pick<ConditionOf<'scan'>, 'viewId' | 'viewName'> | undefined
	listChange: ConditionOf<'scan'>['change']
	trigger: AlertTrigger
	message: string
	urgent: boolean
	cooldownMinutes: string
	end: EndChoice
	endsAt: string
}

export type DraftField =
	| 'instrumentId'
	| 'resolution'
	| 'level'
	| 'ruleValue'
	| 'percent'
	| 'moveMinutes'
	| 'leadMinutes'
	| 'strength'
	| 'silentMinutes'
	| 'cooldownMinutes'
	| 'endsAt'

export type DraftError = 'required' | 'number' | 'past'

export const RANGES = {
	percent: { min: 0.01, max: 1000 },
	moveMinutes: { min: 1, max: 10_080 },
	leadMinutes: { min: 1, max: 1440 },
	strength: { min: 0.01, max: 1 },
	silentMinutes: { min: 2, max: 10_080 },
	cooldownMinutes: { min: 0, max: 10_080 },
} as const

const WHOLE: ReadonlySet<keyof typeof RANGES> = new Set([
	'moveMinutes',
	'leadMinutes',
	'silentMinutes',
	'cooldownMinutes',
])

export const NEEDS_MARKET: ReadonlySet<AlertKind> = new Set(['price', 'move', 'indicator', 'bias'])
const HAS_MARKET: ReadonlySet<AlertKind> = new Set([...NEEDS_MARKET, 'signal', 'silence'])
export const canPickMarket = (kind: AlertKind): boolean => HAS_MARKET.has(kind)

export const emptyDraft = (kind: AlertKind = 'price'): AlertDraft => ({
	kind,
	name: '',
	instrumentId: '',
	resolution: '',
	level: '',
	priceDirection: 'crossing',
	side: 'bid',
	percent: '1',
	moveMinutes: '60',
	moveDirection: 'either',
	indicator: undefined,
	rule: undefined,
	events: 'both',
	signalSide: 'any',
	leadMinutes: '15',
	minImportance: '3',
	subjects: [],
	turns: 'either',
	strength: '0.15',
	silentMinutes: '15',
	list: undefined,
	listChange: 'joins',
	trigger: REPEATS_BY_KIND[kind][0] ?? 'once',
	message: '',
	urgent: false,
	cooldownMinutes: '0',
	end: 'never',
	endsAt: '',
})

export const withKind = (draft: AlertDraft, kind: AlertKind): AlertDraft => ({
	...draft,
	kind,
	trigger: REPEATS_BY_KIND[kind].includes(draft.trigger)
		? draft.trigger
		: (REPEATS_BY_KIND[kind][0] ?? 'once'),
})

export const pickIndicator = (choice: IndicatorChoice): Partial<AlertDraft> => ({
	indicator: choice.condition,
	rule: choice.titles.length === 0 && choice.lines ? firstRule(choice.lines) : undefined,
})

const localInput = (at: string): string => {
	const date = new Date(at)
	const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
	return shifted.toISOString().slice(0, 16)
}

const fieldsOf = (condition: AlertCondition): Partial<AlertDraft> => {
	switch (condition.kind) {
		case 'price':
			return {
				level: String(condition.level),
				priceDirection: condition.direction,
				side: condition.price,
			}
		case 'move':
			return {
				percent: String(condition.percent),
				moveMinutes: String(condition.minutes),
				moveDirection: condition.direction,
				side: condition.price,
			}
		case 'indicator':
			return { ...splitRule(condition), side: condition.price }
		case 'signal':
			return { events: condition.events, signalSide: condition.side }
		case 'release':
			return {
				leadMinutes: String(condition.minutes),
				minImportance: String(condition.minImportance),
				subjects: condition.subjects,
			}
		case 'bias':
			return { turns: condition.turns, strength: String(condition.strength) }
		case 'silence':
			return { silentMinutes: String(condition.minutes) }
		case 'scan':
			return {
				list: { viewId: condition.viewId, viewName: condition.viewName },
				listChange: condition.change,
			}
	}
}

export const draftOf = (alert: NewAlert | ServerAlert): AlertDraft => {
	const base = emptyDraft(alert.condition.kind)
	return {
		...base,
		...fieldsOf(alert.condition),
		name: alert.name,
		instrumentId: alert.instrumentId ?? '',
		resolution: alert.resolution ?? '',
		trigger: alert.trigger ?? base.trigger,
		message: alert.message ?? '',
		urgent: alert.urgent ?? false,
		cooldownMinutes: String(Math.round((alert.cooldownSeconds ?? 0) / 60)),
		end: alert.expiresAt ? 'date' : 'never',
		endsAt: alert.expiresAt ? localInput(alert.expiresAt) : '',
	}
}

const numberError = (key: keyof typeof RANGES, text: string): DraftError | undefined => {
	const value = Number(text)
	const { min, max } = RANGES[key]
	const valid =
		text.trim() !== '' &&
		Number.isFinite(value) &&
		value >= min &&
		value <= max &&
		(!WHOLE.has(key) || Number.isInteger(value))
	return valid ? undefined : 'number'
}

export const draftErrors = (
	draft: AlertDraft,
	now: number,
): Partial<Record<DraftField, DraftError>> => {
	const errors: Partial<Record<DraftField, DraftError>> = {}
	const check = (key: keyof typeof RANGES) => {
		const error = numberError(key, draft[key])
		if (error) errors[key] = error
	}
	if (NEEDS_MARKET.has(draft.kind) && !draft.instrumentId) errors.instrumentId = 'required'
	if (usesBars(draft.kind, draft.trigger) && !draft.resolution) errors.resolution = 'required'
	if (draft.kind === 'price') {
		const level = Number(draft.level)
		if (draft.level.trim() === '') errors.level = 'required'
		else if (!Number.isFinite(level) || level <= 0) errors.level = 'number'
	}
	if (draft.kind === 'indicator' && draft.rule && !draft.rule.target) {
		const { value } = draft.rule
		if (value.trim() === '') errors.ruleValue = 'required'
		else if (!Number.isFinite(Number(value))) errors.ruleValue = 'number'
	}
	if (draft.kind === 'move') {
		check('percent')
		check('moveMinutes')
	}
	if (draft.kind === 'release') check('leadMinutes')
	if (draft.kind === 'bias') check('strength')
	if (draft.kind === 'silence') check('silentMinutes')
	if (draft.trigger !== 'once') check('cooldownMinutes')
	if (draft.end === 'date') {
		const at = Date.parse(draft.endsAt)
		if (Number.isNaN(at)) errors.endsAt = 'required'
		else if (at <= now) errors.endsAt = 'past'
	}
	return errors
}

export const conditionOf = (draft: AlertDraft): AlertCondition | undefined => {
	switch (draft.kind) {
		case 'price':
			return {
				kind: 'price',
				level: Number(draft.level),
				direction: draft.priceDirection,
				price: draft.side,
			}
		case 'move':
			return {
				kind: 'move',
				percent: Number(draft.percent),
				minutes: Number(draft.moveMinutes),
				direction: draft.moveDirection,
				price: draft.side,
			}
		case 'indicator':
			return (
				draft.indicator && {
					...(draft.rule ? withRule(draft.indicator, draft.rule) : draft.indicator),
					price: draft.side,
				}
			)
		case 'signal':
			return { kind: 'signal', events: draft.events, side: draft.signalSide }
		case 'release':
			return {
				kind: 'release',
				minutes: Number(draft.leadMinutes),
				minImportance: Number(draft.minImportance),
				subjects: [...draft.subjects],
			}
		case 'bias':
			return { kind: 'bias', turns: draft.turns, strength: Number(draft.strength) }
		case 'silence':
			return { kind: 'silence', minutes: Number(draft.silentMinutes) }
		case 'scan':
			return draft.list && { kind: 'scan', ...draft.list, change: draft.listChange }
	}
}

export const alertOf = (draft: AlertDraft, fallbackName: string): NewAlert | undefined => {
	const condition = conditionOf(draft)
	if (!condition) return undefined
	return {
		name: (draft.name.trim() || fallbackName).slice(0, 120),
		condition,
		instrumentId: (canPickMarket(draft.kind) && draft.instrumentId) || null,
		resolution:
			usesBars(draft.kind, draft.trigger) || draft.kind === 'signal' || draft.kind === 'price'
				? draft.resolution || null
				: null,
		trigger: draft.trigger,
		message: draft.message.trim(),
		urgent: draft.urgent,
		cooldownSeconds: draft.trigger === 'once' ? 0 : Number(draft.cooldownMinutes) * 60,
		expiresAt: draft.end === 'date' ? new Date(draft.endsAt).toISOString() : null,
	}
}
