import type { MacroSource, StoredRows } from '../api/fundamentals-api'

export type RunRequest = { previousAttempt: string | null; stored: StoredRows }

export type RunOutcome =
	{ phase: 'waiting' } | { phase: 'done'; ok: boolean; added: StoredRows; error: string | null }

export const requestOf = (source: MacroSource): RunRequest => ({
	previousAttempt: source.health?.lastAttemptAt ?? null,
	stored: source.stored,
})

export const runOutcome = (source: MacroSource, request: RunRequest): RunOutcome => {
	const attempt = source.health?.lastAttemptAt ?? null
	if (source.status === 'running' || attempt === request.previousAttempt)
		return { phase: 'waiting' }
	const failed = (source.health?.failures ?? 0) > 0
	return {
		phase: 'done',
		ok: !failed,
		added: {
			events: Math.max(0, source.stored.events - request.stored.events),
			observations: Math.max(0, source.stored.observations - request.stored.observations),
			documents: Math.max(0, source.stored.documents - request.stored.documents),
		},
		error: failed ? (source.health?.lastError ?? null) : null,
	}
}

export const isBusy = (source: MacroSource): boolean =>
	source.status === 'running' || source.status === 'queued'
