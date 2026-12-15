export type TimeAxis = { times: readonly number[]; step: number }

const lowerIndex = (times: readonly number[], time: number): number => {
	let low = 0
	let high = times.length - 1
	while (low < high) {
		const middle = (low + high + 1) >> 1
		if ((times[middle] ?? Number.POSITIVE_INFINITY) <= time) low = middle
		else high = middle - 1
	}
	return low
}

export const timeToLogical = ({ times, step }: TimeAxis, time: number): number | undefined => {
	const first = times[0]
	const last = times[times.length - 1]
	if (first === undefined || last === undefined || step <= 0) return undefined
	if (time <= first) return (time - first) / step
	if (time >= last) return times.length - 1 + (time - last) / step
	const index = lowerIndex(times, time)
	const from = times[index] ?? first
	const to = times[index + 1] ?? last
	return index + (time - from) / (to - from)
}

export const logicalToTime = ({ times, step }: TimeAxis, logical: number): number | undefined => {
	const first = times[0]
	const last = times[times.length - 1]
	if (first === undefined || last === undefined || step <= 0) return undefined
	if (logical <= 0) return first + logical * step
	if (logical >= times.length - 1) return last + (logical - (times.length - 1)) * step
	const index = Math.floor(logical)
	const from = times[index] ?? first
	const to = times[index + 1] ?? last
	return from + (logical - index) * (to - from)
}

export const snapToBar = (axis: TimeAxis, logical: number): number | undefined =>
	logicalToTime(axis, Math.round(logical))
