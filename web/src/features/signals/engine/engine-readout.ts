import type { Track } from '../api/signals-api'

export type EngineReadout = {
	live: number
	trial: number
	testing: number
	markets: number
	closed: number
	winRate: number | undefined
}

const TESTING = new Set(['qualifying', 'waiting'])

export const engineReadout = (tracks: readonly Track[]): EngineReadout => {
	const live = tracks.filter((track) => track.status === 'live')
	const published = tracks.filter((track) => track.status !== 'trial')
	const closed = published.reduce((sum, track) => sum + track.record.closed, 0)
	const wins = published.reduce((sum, track) => sum + track.record.wins, 0)
	return {
		live: live.length,
		trial: tracks.filter((track) => track.status === 'trial').length,
		testing: tracks.filter((track) => TESTING.has(track.status)).length,
		markets: new Set(live.map((track) => track.instrumentId)).size,
		closed,
		winRate: closed === 0 ? undefined : wins / closed,
	}
}
