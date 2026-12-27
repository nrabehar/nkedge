import type { AdminTarget } from '../api/admin-api'
import { formatLag } from './collection'

const PREFERRED = ['H1', 'M30', 'H4', 'M15', 'M5', 'D1', 'M1'] as const

export const chartTarget = (series: readonly AdminTarget[]): AdminTarget | undefined => {
	const stored = series.filter((target) => target.storedBars > 1)
	for (const resolution of PREFERRED) {
		const found = stored.find((target) => target.resolution === resolution)
		if (found) return found
	}
	return stored[0]
}

export const preferredResolution = (codes: readonly string[]): string | undefined =>
	PREFERRED.find((code) => codes.includes(code)) ?? codes[0]

export type SeriesSummary =
	| { kind: 'off' }
	| { kind: 'waiting' }
	| { kind: 'behind'; count: number; lag: string }
	| { kind: 'loading'; count: number }
	| { kind: 'current' }

export const summaryOf = (series: readonly AdminTarget[]): SeriesSummary => {
	const active = series.filter((target) => target.enabled)
	if (active.length === 0) return { kind: 'off' }
	if (active.every((target) => target.storedBars === 0)) return { kind: 'waiting' }
	const behind = active.filter((target) => target.state === 'lagging')
	if (behind.length > 0) {
		const lag = Math.max(...behind.map((target) => target.lagSeconds ?? 0))
		return { kind: 'behind', count: behind.length, lag: formatLag(lag) }
	}
	const loading = active.filter((target) => target.state !== 'ok').length
	return loading > 0 ? { kind: 'loading', count: loading } : { kind: 'current' }
}

export const nearestIndex = (ratio: number, length: number): number =>
	Math.min(length - 1, Math.max(0, Math.round(ratio * (length - 1))))

const SILENCE_MS = 15 * 60_000

export const silenceOf = (targets: readonly AdminTarget[], now: number): number | undefined => {
	const active = targets.filter((target) => target.enabled && target.coveredTo)
	if (!active.some((target) => target.state === 'lagging')) return undefined
	const latest = Math.max(...active.map((target) => target.coveredTo?.getTime() ?? 0))
	return now - latest > SILENCE_MS ? Math.round((now - latest) / 1000) : undefined
}
