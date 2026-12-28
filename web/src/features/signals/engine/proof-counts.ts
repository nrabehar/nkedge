import type { Track } from '../api/signals-api'

export type ProofCounts = { tested: number; trial: number; proven: number }

const UNTESTED: ReadonlySet<Track['status']> = new Set(['qualifying', 'waiting', 'failed'])

export const proofCounts = (tracks: readonly Pick<Track, 'status'>[]): ProofCounts => ({
	tested: tracks.filter((track) => !UNTESTED.has(track.status)).length,
	trial: tracks.filter((track) => track.status === 'trial').length,
	proven: tracks.filter((track) => track.status === 'live').length,
})
