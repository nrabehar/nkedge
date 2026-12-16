import type { Bar } from './bar'
import { categoryOf } from './instrument-category'
import type { InstrumentCategory } from './instrument-category'

export type MarketStatus = 'open' | 'closed' | 'unknown'
export type SessionKind = 'continuous' | 'forex' | 'unknown'

export type SymbolStats = {
	last: number
	change: number
	percent: number
	high: number
	low: number
	volume: number
}

const DAY = 86_400

export const sessionKindOf = (type: string): SessionKind => {
	const category: InstrumentCategory | undefined = categoryOf(type)
	if (category === 'crypto') return 'continuous'
	if (category === 'forex') return 'forex'
	return 'unknown'
}

export const marketStatus = (kind: SessionKind, now: Date): MarketStatus => {
	if (kind === 'continuous') return 'open'
	if (kind === 'unknown') return 'unknown'
	const day = now.getUTCDay()
	const hour = now.getUTCHours() + now.getUTCMinutes() / 60
	if (day === 6) return 'closed'
	if (day === 5 && hour >= 22) return 'closed'
	if (day === 0 && hour < 22) return 'closed'
	return 'open'
}

export const dayStats = (bars: readonly Bar[]): SymbolStats | undefined => {
	const last = bars.at(-1)
	if (!last) return undefined
	const since = last.time - DAY
	let first: Bar | undefined
	let high = Number.NEGATIVE_INFINITY
	let low = Number.POSITIVE_INFINITY
	let volume = 0
	for (let index = bars.length - 1; index >= 0; index -= 1) {
		const bar = bars[index]
		if (!bar || bar.time <= since) break
		first = bar
		high = Math.max(high, bar.high)
		low = Math.min(low, bar.low)
		volume += bar.volume
	}
	if (!first) return undefined
	const change = last.close - first.open
	return {
		last: last.close,
		change,
		percent: first.open === 0 ? 0 : (change / first.open) * 100,
		high,
		low,
		volume,
	}
}
