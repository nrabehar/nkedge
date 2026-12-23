export type MagnetMode = 'off' | 'weak' | 'strong'

export const nearestLevel = (
	price: number,
	y: number,
	candidates: readonly number[],
	toCoordinate: (price: number) => number | null,
	mode: MagnetMode,
	range: number,
): number => {
	if (mode === 'off') return price
	let best = price
	let bestDistance = mode === 'strong' ? Infinity : range
	for (const candidate of candidates) {
		const coordinate = toCoordinate(candidate)
		if (coordinate === null) continue
		const distance = Math.abs(coordinate - y)
		if (distance < bestDistance) {
			best = candidate
			bestDistance = distance
		}
	}
	return best
}
