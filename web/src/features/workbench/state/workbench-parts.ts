import { DEFAULT_STATE, parseState } from './workbench-state'
import type { WorkbenchState } from './workbench-state'

const PLACE_KEYS = [
	'instrumentId',
	'resolution',
	'panels',
	'layout',
	'panes',
	'editing',
	'watchView',
] as const satisfies readonly (keyof WorkbenchState)[]

type PlaceKey = (typeof PLACE_KEYS)[number]
export type Place = Pick<WorkbenchState, PlaceKey>
export type SharedWork = Omit<WorkbenchState, PlaceKey>

const isPlaceKey = (key: string): boolean => PLACE_KEYS.some((place) => place === key)

export const sharedOf = (state: WorkbenchState): SharedWork =>
	Object.fromEntries(
		Object.entries(state).filter(([key, value]) => !isPlaceKey(key) && value !== undefined),
	) as SharedWork

export const placeOf = ({
	instrumentId,
	resolution,
	panels,
	layout,
	panes,
	editing,
	watchView,
}: WorkbenchState): Place => ({
	instrumentId,
	resolution,
	panels,
	layout,
	panes,
	editing,
	watchView,
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

export const parsePlace = (stored: unknown): Place =>
	placeOf(parseState({ ...DEFAULT_STATE, ...(isRecord(stored) ? stored : {}) }))

export const parseShared = (stored: unknown): SharedWork =>
	sharedOf(parseState({ ...DEFAULT_STATE, ...(isRecord(stored) ? stored : {}) }))

export const sameShared = (before: WorkbenchState, after: WorkbenchState): boolean => {
	const left = new Map(Object.entries(sharedOf(before)))
	const right = Object.entries(sharedOf(after))
	return left.size === right.length && right.every(([key, value]) => left.get(key) === value)
}

export const joinParts = (shared: SharedWork, place: Place): WorkbenchState => ({
	...DEFAULT_STATE,
	...shared,
	...place,
})
