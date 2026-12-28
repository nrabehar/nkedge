import type { Bar } from './bar'
import { previousDayClose } from './day-change'

export type Quote = { last: number; change: number; percent: number }

export const dayQuote = (bars: readonly Bar[], timezone: string): Quote | undefined => {
	const latest = bars.at(-1)
	if (!latest) return undefined
	const base = previousDayClose(bars, undefined, timezone) ?? latest.open
	const change = latest.close - base
	return { last: latest.close, change, percent: base === 0 ? 0 : (change / base) * 100 }
}
