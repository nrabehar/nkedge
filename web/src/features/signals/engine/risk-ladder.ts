import type { Signal } from '../api/signals-api'

export type Ladder = {
	stop: number | undefined
	entry: number
	target: number | undefined
	exit: number | undefined
	reward: number | undefined
}

const present = (value: number | null): value is number => value !== null && Number.isFinite(value)

export const riskLadder = (signal: Signal): Ladder | undefined => {
	const reference = present(signal.entryPrice) ? signal.entryPrice : signal.orderPrice
	if (!present(reference)) return undefined
	if (!present(signal.stop) && !present(signal.target)) return undefined
	const prices = [reference, signal.stop, signal.target, signal.exitPrice].filter(present)
	const low = Math.min(...prices)
	const high = Math.max(...prices)
	const span = high - low
	const place = (value: number | null): number | undefined => {
		if (!present(value)) return undefined
		const share = span === 0 ? 0.5 : (value - low) / span
		return signal.side === 'long' ? share : 1 - share
	}
	const risk = present(signal.stop) ? Math.abs(reference - signal.stop) : 0
	const gain = present(signal.target) ? Math.abs(signal.target - reference) : 0
	return {
		stop: place(signal.stop),
		entry: place(reference) ?? 0.5,
		target: place(signal.target),
		exit: place(signal.exitPrice),
		reward: risk > 0 && gain > 0 ? gain / risk : undefined,
	}
}
