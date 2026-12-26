import { TRACK_STATUSES, type TrackStatus } from '../api/signals-api'

export type StatusShare = { status: TrackStatus; count: number; share: number }

export const statusMix = (counts: Readonly<Record<string, number>>): StatusShare[] => {
	const total = TRACK_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0)
	if (total === 0) return []
	return TRACK_STATUSES.flatMap((status) => {
		const count = counts[status] ?? 0
		return count > 0 ? [{ status, count, share: count / total }] : []
	})
}

export const countStatuses = (statuses: readonly TrackStatus[]): Record<string, number> => {
	const counts: Record<string, number> = {}
	for (const status of statuses) counts[status] = (counts[status] ?? 0) + 1
	return counts
}
