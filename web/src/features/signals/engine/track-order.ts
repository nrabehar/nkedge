import type { Track } from '../api/signals-api'

const STATUS_ORDER: readonly Track['status'][] = [
	'live',
	'trial',
	'suspended',
	'qualifying',
	'waiting',
	'failed',
	'rejected',
	'retired',
]

const rank = (track: Track): number => STATUS_ORDER.indexOf(track.status)

export const sortTracks = (tracks: readonly Track[]): Track[] =>
	tracks.toSorted(
		(a, b) =>
			rank(a) - rank(b) ||
			a.model.localeCompare(b.model) ||
			a.symbol.localeCompare(b.symbol) ||
			a.resolution.localeCompare(b.resolution),
	)
