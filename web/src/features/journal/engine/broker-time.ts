const HOUR = 3_600_000
const NEW_YORK_TO_BROKER = 7

const newYork = new Intl.DateTimeFormat('en-US', {
	timeZone: 'America/New_York',
	hour: 'numeric',
	hourCycle: 'h23',
})
const noonOffsets = new Map<number, number>()

const newYorkOffset = (day: number): number => {
	const known = noonOffsets.get(day)
	if (known !== undefined) return known
	const offset = Number(newYork.format(new Date(day + 12 * HOUR))) - 12
	noonOffsets.set(day, offset)
	return offset
}

export const brokerToUtc = (wallTime: number): number => {
	const day = Math.floor(wallTime / (24 * HOUR)) * 24 * HOUR
	return wallTime - (newYorkOffset(day) + NEW_YORK_TO_BROKER) * HOUR
}
