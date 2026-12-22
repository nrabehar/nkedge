import type { Bar } from './bar'

export type Executions = Readonly<Record<number, number>>

export const NO_EXECUTIONS: Executions = {}

const same = (a: Bar | undefined, b: Bar | undefined): boolean =>
	a !== undefined &&
	b !== undefined &&
	a.time === b.time &&
	a.high === b.high &&
	a.low === b.low &&
	a.close === b.close &&
	a.volume === b.volume

export const createTickCounter = (): ((bars: readonly Bar[]) => Executions) => {
	let seen: readonly Bar[] | undefined
	let head = 0
	let tail: Bar | undefined
	let counts: Executions = NO_EXECUTIONS
	return (bars) => {
		if (bars === seen) return counts
		seen = bars
		const first = bars[0]?.time ?? 0
		const last = bars.at(-1)
		if (first !== head || last === undefined || (tail && last.time < tail.time)) {
			counts = NO_EXECUTIONS
		} else if (tail && last.time === tail.time && !same(tail, last)) {
			const key = last.time * 1000
			counts = { ...counts, [key]: (counts[key] ?? 1) + 1 }
		}
		head = first
		tail = last
		return counts
	}
}
