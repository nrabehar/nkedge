import type { SymbolInfo } from '@nkedge/script'

import type { Bar } from './bar'
import { priceDigits } from './format'

export type ScriptSymbol = { ticker: string; timezone: string }

export const DEFAULT_SYMBOL: ScriptSymbol = { ticker: 'SYMBOL', timezone: 'UTC' }

export const symbolFor = (
	ticker: string | undefined,
	timezone: string | undefined,
): ScriptSymbol => ({
	ticker: ticker ?? DEFAULT_SYMBOL.ticker,
	timezone: timezone ?? DEFAULT_SYMBOL.timezone,
})

export const runSymbol = (
	symbol: ScriptSymbol,
	step: number,
	bars: readonly Bar[],
): Partial<SymbolInfo> => ({
	ticker: symbol.ticker,
	timezone: symbol.timezone,
	timeframeSeconds: step,
	mintick: 10 ** -priceDigits(bars.at(-1)?.close),
})
