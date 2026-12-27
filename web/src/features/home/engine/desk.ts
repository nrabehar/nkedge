export const STAGE_KEYS = ['prices', 'strategies', 'models', 'markets', 'signals'] as const
export type StageKey = (typeof STAGE_KEYS)[number]
export type Stage = { key: StageKey; count: number; state: 'done' | 'next' | 'later' }

export const stagesOf = (counts: Readonly<Partial<Record<StageKey, number>>>): Stage[] => {
	const known = STAGE_KEYS.flatMap((key) => {
		const count = counts[key]
		return count === undefined ? [] : [{ key, count }]
	})
	const next = known.find((stage) => stage.count === 0)?.key
	return known.map((stage) => {
		if (stage.key === next) return { ...stage, state: 'next' }
		return { ...stage, state: stage.count > 0 ? 'done' : 'later' }
	})
}

export const ISSUE_KEYS = ['silence', 'prices', 'markets', 'macro', 'ai'] as const
export type IssueKey = (typeof ISSUE_KEYS)[number]
export type Issue = { key: IssueKey; count: number }

export const issuesOf = (counts: Readonly<Partial<Record<IssueKey, number>>>): Issue[] =>
	ISSUE_KEYS.flatMap((key) => {
		const count = counts[key] ?? 0
		return count > 0 ? [{ key, count }] : []
	})

export type Headline =
	| { kind: 'loading' }
	| { kind: 'issues'; count: number }
	| { kind: 'unknown' }
	| { kind: 'next'; stage: StageKey }
	| { kind: 'running' }

export const headlineOf = (input: {
	loading: boolean
	failed: number
	issues: readonly Issue[]
	stages: readonly Stage[]
}): Headline => {
	if (input.loading) return { kind: 'loading' }
	if (input.issues.length > 0) return { kind: 'issues', count: input.issues.length }
	if (input.failed > 0) return { kind: 'unknown' }
	const next = input.stages.find((stage) => stage.state === 'next')
	return next ? { kind: 'next', stage: next.key } : { kind: 'running' }
}

const DAY_MS = 86_400_000

export type ReleaseGroup<T> = { at: string; position: number; events: T[] }

export const releaseGroups = <T extends { scheduledAt: string; importance: number }>(
	events: readonly T[],
	now: number,
): ReleaseGroup<T>[] => {
	const groups = new Map<number, T[]>()
	for (const event of events) {
		const at = Date.parse(event.scheduledAt)
		if (at < now || at > now + DAY_MS) continue
		groups.set(at, [...(groups.get(at) ?? []), event])
	}
	return [...groups.entries()]
		.toSorted(([a], [b]) => a - b)
		.map(([at, items]) => ({
			at: new Date(at).toISOString(),
			position: (at - now) / DAY_MS,
			events: items.toSorted((a, b) => b.importance - a.importance),
		}))
}

export const untilLabel = (iso: string, now: number): string => {
	const minutes = Math.max(0, Math.round((Date.parse(iso) - now) / 60_000))
	if (minutes < 60) return `${minutes} min`
	const rest = minutes % 60
	return rest === 0
		? `${Math.floor(minutes / 60)} h`
		: `${Math.floor(minutes / 60)} h ${rest} min`
}
