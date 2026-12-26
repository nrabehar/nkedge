import type { Track } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'

export const reasonCodes = (reason: string | null): string[] =>
	(reason ?? '')
		.split(',')
		.map((code) => code.trim())
		.filter((code) => code !== '')

export const describeReason = (code: string): string => copy.reasons[code] ?? code

export const describeTrackReason = (track: Track): string => {
	const codes = track.reason ? reasonCodes(track.reason) : (track.qualification?.reasons ?? [])
	return codes.map(describeReason).join(', ')
}
