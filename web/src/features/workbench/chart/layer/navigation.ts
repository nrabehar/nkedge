import type { Bar } from '../../engine/bar'
import type { LogicalRange } from '../view-range'

const KEYBOARD_MARGIN = 0.2

export type CursorTarget = number | 'first' | 'last'

export const cursorIndex = (
	bars: readonly Bar[],
	hoverTime: number | undefined,
	target: CursorTarget,
): number => {
	const count = bars.length
	const current =
		hoverTime === undefined ? count - 1 : bars.findIndex((bar) => bar.time === hoverTime)
	const wanted =
		target === 'first'
			? 0
			: target === 'last'
				? count - 1
				: (current < 0 ? count - 1 : current) + target
	return Math.min(Math.max(wanted, 0), count - 1)
}

export const revealedRange = (range: LogicalRange, index: number): LogicalRange | undefined => {
	if (index >= range.from && index <= range.to) return undefined
	const span = range.to - range.from
	const from =
		index < range.from ? index - span * KEYBOARD_MARGIN : index - span * (1 - KEYBOARD_MARGIN)
	return { from, to: from + span }
}

export const centeredRange = (index: number, range: LogicalRange | null): LogicalRange => {
	const half = range ? (range.to - range.from) / 2 : 60
	return { from: index - half, to: index + half }
}

export const scrollShift = (range: LogicalRange, share: number): number =>
	Math.max(Math.round(((range.to - range.from) * share) / 100), 1)
