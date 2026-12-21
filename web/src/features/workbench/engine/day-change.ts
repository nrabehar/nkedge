import type { Bar } from './bar'
import { secondsSinceMidnight } from './time-format'

const lastBefore = (bars: readonly Bar[], limit: number): Bar | undefined => {
	let found: Bar | undefined
	for (let low = 0, high = bars.length - 1; low <= high;) {
		const middle = (low + high) >> 1
		const bar = bars[middle]
		if (!bar) break
		if (bar.time < limit) {
			found = bar
			low = middle + 1
		} else {
			high = middle - 1
		}
	}
	return found
}

export const previousDayClose = (
	bars: readonly Bar[],
	time: number | undefined,
	timezone: string,
): number | undefined => {
	const at = time ?? bars.at(-1)?.time
	if (at === undefined) return undefined
	const dayStart = at - secondsSinceMidnight(at, timezone)
	return lastBefore(bars, dayStart)?.close
}
