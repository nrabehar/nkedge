import { logicalToTime, timeToLogical } from './time-axis'
import type { TimeAxis } from './time-axis'

type Anchors = Readonly<Record<string, readonly [number, number]>>
type Moved = Record<string, [number, number]>

const movedTime = (axis: TimeAxis, time: number, bars: number): number => {
	const origin = timeToLogical(axis, time / 1000)
	const target = origin === undefined ? undefined : logicalToTime(axis, origin + bars)
	return target === undefined ? time : target * 1000
}

const mapAnchors = (
	anchors: Anchors,
	axis: TimeAxis,
	bars: number,
	priceOf: (price: number) => number,
): Moved =>
	Object.fromEntries(
		Object.entries(anchors).map(([name, [time, price]]) => [
			name,
			[bars === 0 ? time : movedTime(axis, time, bars), priceOf(price)],
		]),
	)

export const shiftAnchors = (
	anchors: Anchors,
	axis: TimeAxis,
	bars: number,
	delta: number,
): Moved => mapAnchors(anchors, axis, bars, (price) => price + delta)

export const moveAnchorsTo = (
	anchors: Anchors,
	axis: TimeAxis,
	target: { time: number; price: number },
	scaled: boolean,
): Moved => {
	const first = Object.values(anchors)[0]
	if (!first) return {}
	const from = timeToLogical(axis, first[0] / 1000)
	const to = timeToLogical(axis, target.time)
	const bars = from === undefined || to === undefined ? 0 : Math.round(to - from)
	return mapAnchors(anchors, axis, bars, (price) =>
		scaled && first[1] !== 0
			? (price / first[1]) * target.price
			: price + target.price - first[1],
	)
}
