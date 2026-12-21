const WINDOW = 40
const MAX_SKEW_MS = 86_400_000

export type MarketClock = {
	now: () => number
	observe: (marketTime: number, localTime?: number) => void
	offset: () => number
	reset: () => void
}

export const createMarketClock = (local: () => number = Date.now): MarketClock => {
	let samples: number[] = []
	let offset = 0
	return {
		now: () => local() + offset,
		observe: (marketTime, localTime = local()) => {
			const sample = marketTime - localTime
			if (!Number.isFinite(sample) || Math.abs(sample) > MAX_SKEW_MS) return
			samples = [...samples.slice(-(WINDOW - 1)), sample]
			offset = Math.max(...samples)
		},
		offset: () => offset,
		reset: () => {
			samples = []
			offset = 0
		},
	}
}

export const marketClock = createMarketClock()
