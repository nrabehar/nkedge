import type { Bar } from './bar'

const LOOKBACK = 50
const MIN_LOOKBACK = 10

export type StorySize = 'calm' | 'usual' | 'large' | 'huge'

export type BarStory = {
	bar: Bar
	percent: number
	direction: 'up' | 'down' | 'flat'
	size: StorySize | undefined
	timesUsual: number | undefined
	volumeTimes: number | undefined
	brokeAbove: number | undefined
	brokeBelow: number | undefined
	rejected: 'top' | 'bottom' | undefined
	gapPercent: number | undefined
	since: { bars: number; percent: number } | undefined
}

const median = (values: readonly number[]): number => {
	const sorted = values.toSorted((a, b) => a - b)
	const half = Math.floor(sorted.length / 2)
	const upper = sorted[half] ?? 0
	return sorted.length % 2 === 1 ? upper : ((sorted[half - 1] ?? 0) + upper) / 2
}

const sizeOf = (times: number): StorySize => {
	if (times >= 3) return 'huge'
	if (times >= 1.6) return 'large'
	return times <= 0.6 ? 'calm' : 'usual'
}

const barsWithout = (
	bars: readonly Bar[],
	index: number,
	beyond: (bar: Bar) => boolean,
): number => {
	let count = 0
	for (let position = index - 1; position >= 0; position -= 1) {
		const bar = bars[position]
		if (!bar || beyond(bar)) break
		count += 1
	}
	return count
}

const rejectionOf = (bar: Bar): BarStory['rejected'] => {
	const range = bar.high - bar.low
	if (range <= 0) return undefined
	const top = (bar.high - Math.max(bar.open, bar.close)) / range
	const bottom = (Math.min(bar.open, bar.close) - bar.low) / range
	if (top >= 0.6) return 'top'
	return bottom >= 0.6 ? 'bottom' : undefined
}

export const barStory = (bars: readonly Bar[], time: number): BarStory | undefined => {
	const index = bars.findIndex((bar) => bar.time === time)
	const bar = bars[index]
	if (!bar) return undefined
	const before = bars.slice(Math.max(0, index - LOOKBACK), index)
	const known = before.length >= MIN_LOOKBACK
	const usualRange = median(before.map((item) => item.high - item.low))
	const usualVolume = median(before.map((item) => item.volume))
	const timesUsual = known && usualRange > 0 ? (bar.high - bar.low) / usualRange : undefined
	const previous = bars[index - 1]
	const change = bar.close - bar.open
	const above = barsWithout(bars, index, (item) => item.high >= bar.high)
	const below = barsWithout(bars, index, (item) => item.low <= bar.low)
	const last = bars.at(-1)
	const gap = previous ? Math.abs(bar.open - previous.close) : 0
	return {
		bar,
		percent: bar.open === 0 ? 0 : (change / bar.open) * 100,
		direction: change > 0 ? 'up' : change < 0 ? 'down' : 'flat',
		size: timesUsual === undefined ? undefined : sizeOf(timesUsual),
		timesUsual,
		volumeTimes: known && usualVolume > 0 ? bar.volume / usualVolume : undefined,
		brokeAbove: above >= 20 ? above : undefined,
		brokeBelow: below >= 20 ? below : undefined,
		rejected: rejectionOf(bar),
		gapPercent:
			previous && previous.close !== 0 && known && gap > usualRange
				? ((bar.open - previous.close) / previous.close) * 100
				: undefined,
		since:
			last && last.time > bar.time && bar.close !== 0
				? {
						bars: bars.length - 1 - index,
						percent: ((last.close - bar.close) / bar.close) * 100,
					}
				: undefined,
	}
}
