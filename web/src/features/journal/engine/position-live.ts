import type { JournalPosition } from '../api/journal-api'
import { directionOf } from './sizing'

export type LiveQuote = { bid: number; ask: number; at: number }
export type LiveQuotes = ReadonlyMap<string, LiveQuote>

export const withQuote = (position: JournalPosition, quotes: LiveQuotes): JournalPosition => {
	const quote = quotes.get(position.instrumentId ?? '')
	const known = position.priceAt === null ? 0 : Date.parse(position.priceAt)
	if (!quote || quote.at < known) return position
	const price = position.side === 'long' ? quote.bid : quote.ask
	return {
		...position,
		bid: quote.bid,
		ask: quote.ask,
		priceAt: new Date(quote.at).toISOString(),
		openResult:
			position.moneyPerPoint === null
				? null
				: directionOf(position.side) *
					(price - position.entryPrice) *
					position.moneyPerPoint,
	}
}

export const priceOf = (position: JournalPosition): number | null =>
	position.side === 'long' ? position.bid : position.ask

export type PositionLadder = {
	stop: number | undefined
	entry: number
	target: number | undefined
	price: number | undefined
}

export const ladderOf = (position: JournalPosition): PositionLadder | undefined => {
	const { stop, entryPrice, target, side } = position
	const price = priceOf(position)
	const values = [stop, entryPrice, target, price].filter((value) => value !== null)
	const low = Math.min(...values)
	const span = Math.max(...values) - low
	if (values.length < 2 || span <= 0) return undefined
	const place = (value: number | null): number | undefined => {
		if (value === null) return undefined
		const share = (value - low) / span
		return side === 'long' ? share : 1 - share
	}
	return {
		stop: place(stop),
		entry: place(entryPrice) ?? 0,
		target: place(target),
		price: place(price),
	}
}

export const distancePercent = (
	position: JournalPosition,
	level: number | null,
): number | undefined => {
	const price = priceOf(position)
	return price === null || level === null || price <= 0
		? undefined
		: (Math.abs(level - price) / price) * 100
}

export type OpenSummary = {
	result: number
	unknown: number
	risk: number
	withoutStop: number
}

export const summarizeOpen = (positions: readonly JournalPosition[]): OpenSummary => {
	const summary: OpenSummary = { result: 0, unknown: 0, risk: 0, withoutStop: 0 }
	for (const position of positions) {
		if (position.openResult === null) summary.unknown += 1
		summary.result += position.openResult ?? 0
		if (position.stop === null) summary.withoutStop += 1
		summary.risk += Math.max(0, -(position.stopResult ?? 0))
	}
	return summary
}
