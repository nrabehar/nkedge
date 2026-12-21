import type { UTCTimestamp } from 'lightweight-charts'

let shift = 0

export const setTimeShift = (seconds: number): boolean => {
	if (seconds === shift) return false
	shift = seconds
	return true
}

export const asTime = (seconds: number): UTCTimestamp => (seconds + shift) as UTCTimestamp

export const realTime = (chartTime: number): number => chartTime - shift
