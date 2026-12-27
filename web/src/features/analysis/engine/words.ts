export const priceDecimals = (price: number): number => {
	const size = Math.abs(price)
	return size < 20 ? 5 : size < 1000 ? 3 : 2
}

const UNITS: Readonly<Record<string, readonly [string, string]>> = {
	M: ['minute', 'minutes'],
	H: ['hour', 'hours'],
	D: ['day', 'days'],
	W: ['week', 'weeks'],
}

export const frameName = (code: string): string => {
	const [, unit = '', digits = ''] = /^([A-Z]+)(\d+)$/.exec(code) ?? []
	const words = UNITS[unit]
	if (!words) return code
	const count = Number(digits)
	return `${count} ${count === 1 ? words[0] : words[1]}`
}

export const horizonName = (minutes: number): string => {
	if (minutes % 1440 === 0) return frameName(`D${minutes / 1440}`)
	if (minutes % 60 === 0) return frameName(`H${minutes / 60}`)
	return frameName(`M${minutes}`)
}
