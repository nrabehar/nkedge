import type {
	JournalMarket,
	JournalTrade,
	Side,
	TradeContext,
	TradeInput,
	TradePatch,
} from '../api/journal-api'
import { isoFromInput, localInput, parseAmount } from './format'
import { levelProblems, type LevelProblem, type TradePlan } from './sizing'

export const OTHER_MARKET = 'other'

export type TradeStart = {
	accountId?: string | undefined
	instrumentId?: string | undefined
	side?: Side | undefined
	entry?: number | undefined
	stop?: number | undefined
	target?: number | undefined
	size?: number | undefined
	signal?: { id: string; model: string } | undefined
	source?: 'manual' | 'chart' | undefined
}

export type TradeDraft = {
	market: string
	symbol: string
	side: Side
	entry: string
	stop: string
	target: string
	size: string
	units: string
	quote: string
	rate: string
	closed: boolean
	openedAt: string
	closedAt: string
	exit: string
	fees: string
	tags: string
	notes: string
	follow: boolean
}

const text = (value: number | null | undefined): string =>
	value === null || value === undefined ? '' : String(value)

export const newDraft = (start: TradeStart, now: Date): TradeDraft => ({
	market: start.instrumentId ?? '',
	symbol: '',
	side: start.side ?? 'long',
	entry: text(start.entry),
	stop: text(start.stop),
	target: text(start.target),
	size: text(start.size),
	units: '',
	quote: '',
	rate: '',
	closed: false,
	openedAt: localInput(now),
	closedAt: localInput(now),
	exit: '',
	fees: '',
	tags: '',
	notes: '',
	follow: true,
})

export const draftOf = (trade: JournalTrade, now: Date): TradeDraft => ({
	...newDraft({}, now),
	market: trade.instrumentId ?? OTHER_MARKET,
	symbol: trade.symbol,
	side: trade.side,
	entry: text(trade.entryPrice),
	stop: text(trade.stop),
	target: text(trade.target),
	size: text(trade.size),
	units: text(trade.contractSize),
	quote: trade.quoteCurrency,
	rate: text(trade.fixedRate),
	openedAt: localInput(new Date(trade.entryAt)),
	fees: trade.fees === 0 ? '' : text(trade.fees),
	tags: trade.tags.join(', '),
	notes: trade.notes,
	follow: trade.follow,
})

export const tagsOf = (value: string): string[] =>
	[
		...new Set(
			value
				.split(',')
				.map((tag) => tag.trim().slice(0, 40))
				.filter(Boolean),
		),
	].slice(0, 20)

const positive = (value: string): number | undefined => {
	const amount = parseAmount(value)
	return amount !== undefined && amount > 0 ? amount : undefined
}

export const planOf = (draft: TradeDraft, context: TradeContext | undefined): TradePlan => ({
	side: draft.side,
	entry: positive(draft.entry),
	stop: positive(draft.stop),
	target: positive(draft.target),
	size: positive(draft.size),
	contractSize: positive(draft.units) ?? context?.contractSize ?? 1,
	rate: positive(draft.rate) ?? context?.rate ?? null,
})

export type DraftProblem = LevelProblem | 'number' | 'date' | 'order'
export type DraftField =
	| 'entry'
	| 'stop'
	| 'target'
	| 'size'
	| 'units'
	| 'rate'
	| 'fees'
	| 'openedAt'
	| 'closedAt'
	| 'exit'

const badNumber = (value: string): boolean => value.trim() !== '' && positive(value) === undefined

const badDate = (value: string, now: number): boolean => {
	const iso = isoFromInput(value)
	return iso === undefined || Date.parse(iso) > now + 60_000
}

export const draftProblems = (
	draft: TradeDraft,
	plan: TradePlan,
	now: number,
): Partial<Record<DraftField, DraftProblem>> => {
	const problems: Partial<Record<DraftField, DraftProblem>> = {}
	for (const field of ['entry', 'stop', 'target', 'size', 'units', 'rate'] as const) {
		if (badNumber(draft[field])) problems[field] = 'number'
	}
	for (const level of levelProblems(plan)) problems[level] ??= level
	if (draft.fees.trim() !== '' && parseAmount(draft.fees) === undefined) problems.fees = 'number'
	if (badDate(draft.openedAt, now)) problems.openedAt = 'date'
	if (draft.closed) {
		if (badNumber(draft.exit)) problems.exit = 'number'
		if (badDate(draft.closedAt, now)) problems.closedAt = 'date'
		else if (Date.parse(draft.closedAt) < Date.parse(draft.openedAt))
			problems.closedAt = 'order'
	}
	return problems
}

export const isComplete = (draft: TradeDraft, plan: TradePlan): boolean =>
	(draft.market === OTHER_MARKET
		? draft.symbol.trim() !== '' && draft.quote !== ''
		: draft.market !== '') &&
	plan.entry !== undefined &&
	plan.size !== undefined &&
	(!draft.closed || positive(draft.exit) !== undefined)

const optional = <T>(key: string, value: T | undefined): Record<string, T> =>
	value === undefined ? {} : { [key]: value }

export const inputOf = (
	draft: TradeDraft,
	plan: TradePlan,
	accountId: string,
	start: TradeStart,
): TradeInput | undefined => {
	const { entry, size } = plan
	if (entry === undefined || size === undefined) return undefined
	const exitPrice = draft.closed ? positive(draft.exit) : undefined
	const signal = start.signal && draft.market === start.instrumentId ? start.signal : undefined
	return {
		accountId,
		side: draft.side,
		size,
		entryPrice: entry,
		contractSize: plan.contractSize,
		stop: plan.stop ?? null,
		target: plan.target ?? null,
		fixedRate: positive(draft.rate) ?? null,
		fees: parseAmount(draft.fees) ?? 0,
		tags: tagsOf(draft.tags),
		notes: draft.notes,
		follow: draft.follow,
		source: start.source ?? 'manual',
		...(draft.market === OTHER_MARKET
			? { symbol: draft.symbol.trim() }
			: { instrumentId: draft.market }),
		...(draft.quote === '' ? {} : { quoteCurrency: draft.quote }),
		...(signal ? { signalId: signal.id } : {}),
		...optional('entryAt', isoFromInput(draft.openedAt)),
		...(exitPrice === undefined
			? {}
			: { exit: { price: exitPrice, ...optional('at', isoFromInput(draft.closedAt)) } }),
	}
}

export const patchOf = (before: TradeDraft, draft: TradeDraft, plan: TradePlan): TradePatch => {
	const changed = (field: keyof TradeDraft): boolean => before[field] !== draft[field]
	return {
		...(changed('entry') ? { entryPrice: plan.entry ?? 0 } : {}),
		...(changed('size') ? { size: plan.size ?? 0 } : {}),
		...(changed('stop') ? { stop: plan.stop ?? null } : {}),
		...(changed('target') ? { target: plan.target ?? null } : {}),
		...(changed('units') ? { contractSize: plan.contractSize } : {}),
		...(changed('quote') && draft.quote !== '' ? { quoteCurrency: draft.quote } : {}),
		...(changed('rate') ? { fixedRate: positive(draft.rate) ?? null } : {}),
		...(changed('openedAt') ? optional('entryAt', isoFromInput(draft.openedAt)) : {}),
		...(changed('fees') ? { fees: parseAmount(draft.fees) ?? 0 } : {}),
		...(changed('tags') ? { tags: tagsOf(draft.tags) } : {}),
		...(changed('notes') ? { notes: draft.notes } : {}),
		...(changed('follow') ? { follow: draft.follow } : {}),
	}
}

export const marketName = (market: JournalMarket): string =>
	market.name && market.name !== market.symbol
		? `${market.symbol} · ${market.name}`
		: market.symbol
