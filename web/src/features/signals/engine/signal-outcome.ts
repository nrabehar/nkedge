import type { Signal } from '../api/signals-api'
import { durationName, minutesBetween } from './durations'

export type Distances = { risk: number | undefined; reward: number | undefined }

export const distances = (
	signal: Pick<Signal, 'entryPrice' | 'orderPrice' | 'stop' | 'target'>,
): Distances => {
	const from = signal.entryPrice ?? signal.orderPrice
	const share = (level: number | null): number | undefined =>
		from === null || from === 0 || level === null
			? undefined
			: (Math.abs(level - from) / from) * 100
	return { risk: share(signal.stop), reward: share(signal.target) }
}

export const heldFor = (signal: Pick<Signal, 'entryAt' | 'exitAt'>): string | undefined =>
	signal.entryAt && signal.exitAt
		? durationName(minutesBetween(signal.entryAt, signal.exitAt))
		: undefined
