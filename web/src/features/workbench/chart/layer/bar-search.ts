import type { Bar } from '../../engine/bar'

export const barAt = (bars: readonly Bar[], time: number): Bar | undefined => {
	let low = 0
	let high = bars.length - 1
	while (low <= high) {
		const mid = (low + high) >> 1
		const bar = bars[mid]
		if (!bar) return undefined
		if (bar.time === time) return bar
		if (bar.time < time) low = mid + 1
		else high = mid - 1
	}
	return undefined
}

export const barAtOrBefore = (bars: readonly Bar[], time: number): Bar | undefined => {
	let found: Bar | undefined
	for (let low = 0, high = bars.length - 1; low <= high;) {
		const middle = (low + high) >> 1
		const bar = bars[middle]
		if (!bar) break
		if (bar.time <= time) {
			found = bar
			low = middle + 1
		} else {
			high = middle - 1
		}
	}
	return found
}
