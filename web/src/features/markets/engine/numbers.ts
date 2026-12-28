const priceDecimals = (price: number): number => {
	const size = Math.abs(price)
	return size < 20 ? 5 : size < 1000 ? 3 : 2
}

export const priceText = (price: number): string => {
	const digits = priceDecimals(price)
	return price.toLocaleString('en-US', {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})
}

export const percentText = (share: number, digits = 2): string => {
	const text = `${Math.abs(share * 100).toFixed(digits)}%`
	if (Number(Math.abs(share * 100).toFixed(digits)) === 0) return text
	return `${share > 0 ? '+' : '−'}${text}`
}

export const sizeText = (share: number): string => {
	const percent = Math.abs(share * 100)
	return `${percent.toFixed(percent >= 1 ? 1 : 2)}%`
}

export const liveChange = (change: number | null, price: number, live: number | undefined) => {
	if (change === null || live === undefined || change <= -1) return change
	return (live * (1 + change)) / price - 1
}
