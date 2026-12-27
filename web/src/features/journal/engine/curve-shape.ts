export type CurveSpot = { x: number; y: number; index: number }
export type CurveShape = { line: string; area: string; base: number; spots: CurveSpot[] }

export const curveShape = (
	times: readonly number[],
	values: readonly number[],
	base: number,
): CurveShape | undefined => {
	const first = times[0]
	const last = times.at(-1)
	if (first === undefined || last === undefined || times.length < 2) return undefined
	const low = values.reduce((least, value) => Math.min(least, value), base)
	const high = values.reduce((most, value) => Math.max(most, value), base)
	const span = high - low || 1
	const length = last - first
	const place = (value: number): number => ((high - value) / span) * 100
	const spots = values.map((value, index) => ({
		x:
			length === 0
				? (index / (values.length - 1)) * 100
				: (((times[index] ?? first) - first) / length) * 100,
		y: place(value),
		index,
	}))
	const line = spots
		.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
		.join(' ')
	const floor = place(base)
	return { line, area: `${line} L100 ${floor} L0 ${floor} Z`, base: floor, spots }
}

export const nearestSpot = (spots: readonly CurveSpot[], x: number): number => {
	let best = 0
	let distance = Infinity
	for (const spot of spots) {
		const away = Math.abs(spot.x - x)
		if (away > distance) break
		best = spot.index
		distance = away
	}
	return best
}
