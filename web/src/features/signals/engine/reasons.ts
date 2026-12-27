import { formatDecimal } from '$/format-decimal'

import type { Track } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'

export const reasonCodes = (reason: string | null): string[] =>
	(reason ?? '')
		.split(',')
		.map((code) => code.trim())
		.filter((code) => code !== '')

export const describeReason = (code: string): string => copy.reasons[code] ?? code

const certaintyText = (value: number): string =>
	formatDecimal(String(value), { maximumFractionDigits: 1 })

export const describeTrackReason = (track: Track): string => {
	const result = track.qualification
	if (track.status === 'trial' && result && track.reason !== 'data_gap')
		return copy.mayBeLuck(
			certaintyText(result.certainty),
			certaintyText(result.requiredCertainty),
		)
	const codes = track.reason ? reasonCodes(track.reason) : (track.qualification?.reasons ?? [])
	return codes.map(describeReason).join(', ')
}
