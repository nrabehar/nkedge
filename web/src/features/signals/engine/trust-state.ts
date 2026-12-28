import type { Track } from '../api/signals-api'

export type TrustState =
	| { kind: 'proven'; proven: number; trial: number }
	| { kind: 'testing'; done: number; total: number; trial: number }
	| { kind: 'trial'; trial: number; total: number }
	| { kind: 'none'; total: number }
	| { kind: 'empty' }

export const trustState = (tracks: readonly Pick<Track, 'status'>[]): TrustState => {
	const count = (...statuses: Track['status'][]): number =>
		tracks.filter((track) => statuses.includes(track.status)).length
	const total = tracks.length
	const proven = count('live')
	const trial = count('trial')
	const testing = count('qualifying')
	if (total === 0) return { kind: 'empty' }
	if (proven > 0) return { kind: 'proven', proven, trial }
	if (testing > 0) return { kind: 'testing', done: total - testing, total, trial }
	return trial > 0 ? { kind: 'trial', trial, total } : { kind: 'none', total }
}
