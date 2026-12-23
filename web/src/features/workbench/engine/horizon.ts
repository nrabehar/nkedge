export const HORIZON_LOOKBACK = 120
export const INNER_SIGMA = 1
export const OUTER_SIGMA = 2

export const barSigma = (
	closes: readonly number[],
	lookback = HORIZON_LOOKBACK,
): number | undefined => {
	const window = closes.slice(-(lookback + 1))
	const returns: number[] = []
	for (let index = 1; index < window.length; index += 1) {
		const previous = window[index - 1]
		const current = window[index]
		if (previous === undefined || current === undefined || !(previous > 0) || !(current > 0))
			continue
		returns.push(Math.log(current / previous))
	}
	if (returns.length < 2) return undefined
	const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length
	const variance =
		returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1)
	const sigma = Math.sqrt(variance)
	return sigma > 0 && Number.isFinite(sigma) ? sigma : undefined
}

export const bandAt = (
	origin: number,
	sigma: number,
	multiple: number,
	ahead: number,
): { upper: number; lower: number } => {
	const spread = multiple * sigma * Math.sqrt(Math.max(ahead, 0))
	return { upper: origin * Math.exp(spread), lower: origin * Math.exp(-spread) }
}
