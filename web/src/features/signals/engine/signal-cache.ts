import { SIGNAL_LIMIT, type Signal } from '../api/signals-api'

const ACTIVE_STATES = new Set(['pending', 'open'])

export const isActive = (signal: Signal): boolean => ACTIVE_STATES.has(signal.state)

const newestFirst = (a: Signal, b: Signal): number =>
	Date.parse(b.signaledAt) - Date.parse(a.signaledAt)

export const mergeSignal = (
	list: readonly Signal[],
	signal: Signal,
	limit = SIGNAL_LIMIT,
): Signal[] =>
	[signal, ...list.filter((item) => item.id !== signal.id)].toSorted(newestFirst).slice(0, limit)
