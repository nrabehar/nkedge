import { TARGET_STATES } from '../api/admin-api'
import type { AdminTarget } from '../api/admin-api'

export type TargetState = AdminTarget['state']

export { TARGET_STATES }

const ATTENTION: ReadonlySet<TargetState> = new Set(['lagging', 'pending'])

export const needsAttention = (state: TargetState): boolean => ATTENTION.has(state)

export type TargetGroup = {
	instrumentId: string
	symbol: string
	source: string
	state: TargetState
	targets: AdminTarget[]
}

const rank = (state: TargetState): number => TARGET_STATES.indexOf(state)

export const worstState = (states: readonly TargetState[]): TargetState =>
	states.reduce<TargetState>(
		(worst, state) => (rank(state) < rank(worst) ? state : worst),
		'disabled',
	)

export const countStates = (targets: readonly AdminTarget[]): ((state: TargetState) => number) => {
	const counts = new Map<TargetState, number>()
	for (const target of targets) counts.set(target.state, (counts.get(target.state) ?? 0) + 1)
	return (state) => counts.get(state) ?? 0
}

export const filterTargets = (
	targets: readonly AdminTarget[],
	state: TargetState | undefined,
	query: string,
): AdminTarget[] => {
	const term = query.trim().toLowerCase()
	return targets.filter(
		(target) =>
			(state === undefined || target.state === state) &&
			(term === '' ||
				target.symbol.toLowerCase().includes(term) ||
				target.source.toLowerCase().includes(term)),
	)
}

export const groupTargets = (
	targets: readonly AdminTarget[],
	order: (target: AdminTarget) => number,
): TargetGroup[] => {
	const groups = new Map<string, AdminTarget[]>()
	for (const target of targets) {
		const bucket = groups.get(target.instrumentId) ?? []
		bucket.push(target)
		groups.set(target.instrumentId, bucket)
	}
	return [...groups.values()]
		.map((items): TargetGroup => {
			const sorted = items.toSorted((a, b) => order(a) - order(b))
			const first = sorted[0]
			return {
				instrumentId: first?.instrumentId ?? '',
				symbol: first?.symbol ?? '',
				source: first?.source ?? '',
				state: worstState(sorted.map((item) => item.state)),
				targets: sorted,
			}
		})
		.toSorted(
			(a, b) =>
				rank(a.state) - rank(b.state) ||
				a.symbol.localeCompare(b.symbol) ||
				a.source.localeCompare(b.source),
		)
}

export const resolutionOrder = (
	resolutionsOf: (source: string) => readonly string[] | undefined,
): ((target: AdminTarget) => number) => {
	return (target) => {
		const known = resolutionsOf(target.source) ?? []
		const index = known.indexOf(target.resolution)
		return index === -1 ? known.length : index
	}
}

export const columnOrder = (step: number | null | undefined): number =>
	step === null ? -1 : (step ?? Number.MAX_SAFE_INTEGER)

export const missingSeries = (
	instrumentIds: readonly string[],
	collectable: readonly string[],
	targets: readonly Pick<AdminTarget, 'instrumentId' | 'resolution'>[],
): { instrumentIds: string[]; resolutions: string[] } => {
	const held = new Set(targets.map((target) => `${target.instrumentId}:${target.resolution}`))
	const gaps = instrumentIds.flatMap((id) =>
		collectable.filter((code) => !held.has(`${id}:${code}`)).map((code) => ({ id, code })),
	)
	return {
		instrumentIds: [...new Set(gaps.map((gap) => gap.id))],
		resolutions: [...new Set(gaps.map((gap) => gap.code))],
	}
}

export const formatLag = (seconds: number | null | undefined): string => {
	if (seconds === null || seconds === undefined) return '—'
	if (seconds < 60) return 'now'
	if (seconds < 3600) return `${Math.round(seconds / 60)} min`
	if (seconds < 86_400) return `${(seconds / 3600).toFixed(1)} h`
	return `${(seconds / 86_400).toFixed(1)} d`
}

export const formatDay = (date: Date | null | undefined): string =>
	date ? date.toISOString().slice(0, 10) : '—'

const moment = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export const formatMoment = (date: Date | null | undefined): string =>
	date ? moment.format(date) : '—'

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

const AGE_STEPS = [
	['year', 31_536_000_000],
	['month', 2_592_000_000],
	['day', 86_400_000],
	['hour', 3_600_000],
	['minute', 60_000],
] as const

export const formatAge = (date: Date, now: number): string => {
	const elapsed = now - date.getTime()
	for (const [unit, ms] of AGE_STEPS) {
		if (Math.abs(elapsed) >= ms) return relative.format(-Math.round(elapsed / ms), unit)
	}
	return relative.format(0, 'second')
}

export type Health = {
	total: number
	attention: number
	worst: TargetState
	maxLag: number | undefined
}

export const healthOf = (targets: readonly AdminTarget[]): Health => {
	const count = countStates(targets)
	const lags = targets
		.filter((target) => target.enabled && typeof target.lagSeconds === 'number')
		.map((target) => target.lagSeconds ?? 0)
	return {
		total: targets.length,
		attention: TARGET_STATES.filter(needsAttention).reduce(
			(sum, state) => sum + count(state),
			0,
		),
		worst: worstState(targets.map((target) => target.state)),
		maxLag: lags.length === 0 ? undefined : Math.max(...lags),
	}
}
