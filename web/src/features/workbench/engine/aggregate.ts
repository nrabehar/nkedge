import type { Bar } from './bar'
import type { ResolutionCode, ResolutionInfo } from './resolutions'
import { infoOf } from './resolutions'

const monthStart = (seconds: number, months: number): number => {
	const date = new Date(seconds * 1000)
	const index = date.getUTCFullYear() * 12 + date.getUTCMonth()
	const aligned = index - (index % months)
	return Date.UTC(Math.floor(aligned / 12), aligned % 12, 1) / 1000
}

const bucketOf = (info: ResolutionInfo, time: number): number =>
	info.unit === 'MN'
		? monthStart(time, info.count)
		: Math.floor(time / info.seconds) * info.seconds

export const hasFixedLength = (code: ResolutionCode): boolean => infoOf(code)?.unit !== 'MN'

export const isDerived = (code: ResolutionCode): boolean => infoOf(code)?.source !== undefined

export const aggregateBars = (bars: readonly Bar[], code: ResolutionCode): Bar[] => {
	const info = infoOf(code)
	if (!info) return [...bars]
	const result: Bar[] = []
	for (const bar of bars) {
		const time = bucketOf(info, bar.time)
		const last = result.at(-1)
		if (last && last.time === time) {
			last.high = Math.max(last.high, bar.high)
			last.low = Math.min(last.low, bar.low)
			last.close = bar.close
			last.volume += bar.volume
		} else {
			result.push({ ...bar, time })
		}
	}
	return result
}
