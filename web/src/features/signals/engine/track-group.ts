import type { Track, TrackStatus } from '../api/signals-api'

export const TRACK_GROUPS = ['publishing', 'trial', 'testing', 'stopped', 'attention'] as const
export type TrackGroup = (typeof TRACK_GROUPS)[number]

const GROUP: Record<TrackStatus, TrackGroup> = {
	live: 'publishing',
	trial: 'trial',
	qualifying: 'testing',
	waiting: 'testing',
	rejected: 'stopped',
	retired: 'stopped',
	suspended: 'attention',
	failed: 'attention',
}

export const groupOf = (status: TrackStatus): TrackGroup => GROUP[status]

export const groupCounts = (
	tracks: readonly Pick<Track, 'status'>[],
): Record<TrackGroup, number> => {
	const counts: Record<TrackGroup, number> = {
		publishing: 0,
		trial: 0,
		testing: 0,
		stopped: 0,
		attention: 0,
	}
	for (const track of tracks) counts[groupOf(track.status)] += 1
	return counts
}
