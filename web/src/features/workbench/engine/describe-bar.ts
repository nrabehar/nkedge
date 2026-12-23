import type { Bar } from './bar'
import { formatChange, formatPrice, formatVolume } from './format'

export const describeBar = (
	time: string,
	bar: Bar,
	previousClose: number | undefined,
	digits: number,
	withVolume: boolean,
): string => {
	const change = formatChange(bar.close, previousClose, digits)
	const parts = [
		time,
		`open ${formatPrice(bar.open, digits)}`,
		`high ${formatPrice(bar.high, digits)}`,
		`low ${formatPrice(bar.low, digits)}`,
		`close ${formatPrice(bar.close, digits)}`,
	]
	if (change) parts.push(`change ${change.text}`)
	if (withVolume) parts.push(`volume ${formatVolume(bar.volume)}`)
	return `${parts.join(', ')}.`
}
