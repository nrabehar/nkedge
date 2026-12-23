import type { Bar } from './bar'

export const DEFAULT_ATR_LENGTH = 14

export const brickSize = (bars: readonly Bar[], length = DEFAULT_ATR_LENGTH): number => {
	const recent = bars.slice(-length - 1)
	let total = 0
	let count = 0
	for (const [index, bar] of recent.entries()) {
		const previous = recent[index - 1]
		if (!previous) continue
		total += Math.max(
			bar.high - bar.low,
			Math.abs(bar.high - previous.close),
			Math.abs(bar.low - previous.close),
		)
		count += 1
	}
	const atr = count > 0 ? Number((total / count).toPrecision(2)) : 0
	if (atr > 0) return atr
	const last = bars.at(-1)
	return last ? Math.max(Math.abs(last.close) * 0.001, Number.EPSILON) : 1
}
