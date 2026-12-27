const digitsFor = (value: number): number => {
	const size = Math.abs(value)
	if (size >= 1000) return 2
	if (size >= 20) return 3
	return 5
}

export const priceText = (value: number): string => String(Number(value.toFixed(digitsFor(value))))
