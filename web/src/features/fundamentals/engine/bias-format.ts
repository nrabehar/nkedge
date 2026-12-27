import { FACTORS, type BiasBoard, type Factor, type Validation } from '../api/fundamentals-api'

export type Stance = 'strong_long' | 'lean_long' | 'neutral' | 'lean_short' | 'strong_short'

const LEAN = 0.15
const STRONG = 0.4

export const stanceOf = (score: number): Stance => {
	if (score >= STRONG) return 'strong_long'
	if (score >= LEAN) return 'lean_long'
	if (score <= -STRONG) return 'strong_short'
	if (score <= -LEAN) return 'lean_short'
	return 'neutral'
}

export const directionOf = (score: number): 'up' | 'down' | 'flat' => {
	const stance = stanceOf(score)
	if (stance === 'neutral') return 'flat'
	return stance.endsWith('long') ? 'up' : 'down'
}

export const signedPercent = (score: number): string => {
	const value = Math.round(score * 100)
	if (value === 0) return '0'
	return value > 0 ? `+${value}` : `−${Math.abs(value)}`
}

export const countdown = (untilIso: string, now: number): string => {
	const left = Math.max(0, Math.round((Date.parse(untilIso) - now) / 1000))
	const minutes = Math.floor(left / 60)
	const seconds = left % 60
	return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export type LadderRow = { subject: string; score: number }

export const strengthLadder = (board: BiasBoard): LadderRow[] =>
	board.subjects
		.map((row) => ({ subject: row.subject, score: row.score }))
		.toSorted((a, b) => b.score - a.score || a.subject.localeCompare(b.subject))

export type ContributionRow = { factor: Factor; value: number; share: number }

export const contributionRows = (
	contributions: Partial<Record<Factor, number>>,
): ContributionRow[] => {
	const rows = FACTORS.flatMap((factor) => {
		const value = contributions[factor]
		return value === undefined ? [] : [{ factor, value }]
	})
	const largest = Math.max(0.0001, ...rows.map((row) => Math.abs(row.value)))
	return rows.map((row) => ({ ...row, share: Math.abs(row.value) / largest }))
}

const HOUR_MS = 3_600_000

export const releaseWindow = (now: number): { from: string; to: string } => ({
	from: new Date(now - HOUR_MS).toISOString(),
	to: new Date(now + 24 * HOUR_MS).toISOString(),
})

export type ValidationCell = Pick<Validation, 'ic' | 'tStat' | 'hitRate' | 'samples' | 'passed'>

export type ValidationRow = {
	factor: string
	cells: (ValidationCell | undefined)[]
}

const factorOrder = (factor: string): number => {
	const index = FACTORS.findIndex((known) => known === factor)
	return index === -1 ? FACTORS.length : index
}

export const validationGrid = (
	validations: readonly Validation[],
): { horizons: number[]; rows: ValidationRow[] } => {
	const horizons = [...new Set(validations.map((item) => item.horizonMinutes))].toSorted(
		(a, b) => a - b,
	)
	const factors = [...new Set(validations.map((item) => item.factor))]
	return {
		horizons,
		rows: factors
			.toSorted((a, b) => factorOrder(a) - factorOrder(b))
			.map((factor) => ({
				factor,
				cells: horizons.map((horizon) =>
					validations.find(
						(item) => item.factor === factor && item.horizonMinutes === horizon,
					),
				),
			})),
	}
}

export type InfluenceState = {
	factor: string
	provenAt: number | undefined
	hitRate: number | undefined
}

export const influenceStates = (validations: readonly Validation[]): InfluenceState[] =>
	validationGrid(validations)
		.rows.filter((row) => row.factor !== 'combined')
		.map(({ factor }) => {
			const own = validations.filter((item) => item.factor === factor && item.samples > 0)
			const best = own.toSorted((a, b) => b.tStat - a.tStat)[0]
			const proven = own
				.filter((item) => item.passed)
				.toSorted((a, b) => b.tStat - a.tStat)[0]
			return {
				factor,
				provenAt: proven?.horizonMinutes,
				hitRate: (proven ?? best)?.hitRate,
			}
		})

export const delayText = (minutes: number): string => {
	const [count, unit] =
		minutes % 1440 === 0
			? [minutes / 1440, 'day']
			: minutes % 60 === 0
				? [minutes / 60, 'hour']
				: [minutes, 'minute']
	return `${count} ${unit}${count === 1 ? '' : 's'}`
}

export const horizonLabel = (minutes: number): string => {
	if (minutes % 1440 === 0) return `${minutes / 1440}d`
	if (minutes % 60 === 0) return `${minutes / 60}h`
	return `${minutes}m`
}

export const ageLabel = (iso: string, now: number): string => {
	const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
	if (minutes < 1) return 'now'
	if (minutes < 60) return `${minutes}m ago`
	if (minutes < 2880) return `${Math.round(minutes / 60)}h ago`
	return `${Math.round(minutes / 1440)}d ago`
}
