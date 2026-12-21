export type MagnetMode = 'off' | 'weak' | 'strong'

export const WEAK_RANGE = 40

export const nearestLevel = (
	price: number,
	y: number,
	candidates: readonly number[],
	toCoordinate: (price: number) => number | null,
	mode: MagnetMode,
): number => {
	if (mode === 'off') return price
	let best = price
	let bestDistance = mode === 'strong' ? Infinity : WEAK_RANGE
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
