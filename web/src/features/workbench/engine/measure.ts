import type { Bar } from './bar'

export type MeasurePoint = { index: number; price: number }

export type Measurement = {
	change: number
	percent: number
	bars: number
	seconds: number
	volume: number
	direction: 'up' | 'down' | 'flat'
}

const directionOf = (change: number): Measurement['direction'] =>
	change > 0 ? 'up' : change < 0 ? 'down' : 'flat'

export const measure = (
	bars: readonly Bar[],
	step: number,
	from: MeasurePoint,
	to: MeasurePoint,
): Measurement => {
	const change = to.price - from.price
	const first = Math.min(from.index, to.index)
	const last = Math.max(from.index, to.index)
	const start = bars[first]
	const end = bars[last]
	const covered = bars.slice(Math.max(0, first), last + 1)
	return {
		change,
		percent: from.price === 0 ? 0 : (change / from.price) * 100,
		bars: last - first,
		seconds: start && end ? end.time - start.time : (last - first) * step,
		volume: covered.reduce((sum, bar) => sum + bar.volume, 0),
		direction: directionOf(change),
	}
}

const UNITS = [
	['d', 86_400],
	['h', 3600],
	['min', 60],
	['s', 1],
] as const

export const durationText = (seconds: number): string => {
	let rest = Math.round(seconds)
	const parts: string[] = []
	for (const [unit, size] of UNITS) {
		const count = Math.floor(rest / size)
		if (count === 0 && (parts.length === 0 || rest === 0)) continue
		rest -= count * size
		parts.push(`${String(count)} ${unit}`)
		if (parts.length === 2) break
	}
	return parts.length === 0 ? '0 min' : parts.join(' ')
}
