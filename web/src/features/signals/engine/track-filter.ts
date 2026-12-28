import { matchesText } from '$/listing'

import type { Track } from '../api/signals-api'
import { groupOf, type TrackGroup } from './track-group'

export type TrackFilter = { group: TrackGroup | 'all'; query: string }

export const filterTracks = (
	tracks: readonly Track[],
	{ group, query }: TrackFilter,
	frame: (resolution: string) => string,
): Track[] =>
	tracks.filter(
		(track) =>
			(group === 'all' || groupOf(track.status) === group) &&
			matchesText(
				`${track.symbol} ${track.model} ${track.resolution} ${frame(track.resolution)}`,
				query,
			),
	)
