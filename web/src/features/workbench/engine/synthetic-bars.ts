import { DEFAULT_REVERSAL_BOXES, kagi, pointFigure, rangeBars } from './synthetic-reversals'
import type { Bar } from './bar'
import { brickSize, DEFAULT_ATR_LENGTH } from './brick-size'

export const DEFAULT_LINE_BREAK_DEPTH = 3
const MAX_BRICKS_PER_BAR = 500

const stamp = (time: number, step: number, index: number, count: number): number => {
	if (count <= 1) return time
	const spacing = Math.max(1, Math.floor(step / count))
	return time + index * spacing
}

type Brick = { open: number; close: number }

const toBar = (brick: Brick, time: number, volume: number): Bar => ({
	time,
	open: brick.open,
	high: Math.max(brick.open, brick.close),
	low: Math.min(brick.open, brick.close),
	close: brick.close,
	volume,
})

export const renko = (bars: readonly Bar[], step: number, size = brickSize(bars)): Bar[] => {
	const first = bars[0]
	if (!first || size <= 0) return []
	const result: Bar[] = []
	let top = Math.round(first.close / size) * size
	let bottom = top
	for (const bar of bars) {
		const bricks: Brick[] = []
		const limit = Math.max(1, Math.min(MAX_BRICKS_PER_BAR, step - 1))
		while (bricks.length < limit) {
			if (bar.close >= top + size) {
				bricks.push({ open: top, close: top + size })
				bottom = top
				top += size
			} else if (bar.close <= bottom - size) {
				bricks.push({ open: bottom, close: bottom - size })
				top = bottom
				bottom -= size
			} else {
				break
			}
		}
		if (bricks.length >= limit) {
			top = Math.round(bar.close / size) * size
			bottom = top
		}
		for (const [index, brick] of bricks.entries()) {
			result.push(
				toBar(
					brick,
					stamp(bar.time, step, index, bricks.length),
					index === 0 ? bar.volume : 0,
				),
			)
		}
	}
	return result
}

export const lineBreak = (bars: readonly Bar[], depth = DEFAULT_LINE_BREAK_DEPTH): Bar[] => {
	const first = bars[0]
	if (!first) return []
	const lines: Array<{ brick: Brick; time: number; volume: number }> = []
	let previousClose = first.open
	for (const bar of bars) {
		const last = lines.at(-1)
		const close = bar.close
		if (!last) {
			if (close !== previousClose) {
				lines.push({
					brick: { open: previousClose, close },
					time: bar.time,
					volume: bar.volume,
				})
			}
			continue
		}
		const rising = last.brick.close > last.brick.open
		const recent = lines.slice(-depth).map((line) => line.brick)
		const ceiling = Math.max(...recent.flatMap((brick) => [brick.open, brick.close]))
		const floor = Math.min(...recent.flatMap((brick) => [brick.open, brick.close]))
		if (rising && close > last.brick.close) {
			lines.push({
				brick: { open: last.brick.close, close },
				time: bar.time,
				volume: bar.volume,
			})
		} else if (!rising && close < last.brick.close) {
			lines.push({
				brick: { open: last.brick.close, close },
				time: bar.time,
				volume: bar.volume,
			})
		} else if (rising && close < floor) {
			lines.push({
				brick: { open: last.brick.open, close },
				time: bar.time,
				volume: bar.volume,
			})
		} else if (!rising && close > ceiling) {
			lines.push({
				brick: { open: last.brick.open, close },
				time: bar.time,
				volume: bar.volume,
			})
		}
		previousClose = close
	}
	return lines.map((line) => toBar(line.brick, line.time, line.volume))
}

export type SyntheticParams = {
	atrLength: number
	lineBreakDepth: number
	reversalBoxes: number
	kagiMultiple: number
}

export const DEFAULT_SYNTHETIC: SyntheticParams = {
	atrLength: DEFAULT_ATR_LENGTH,
	lineBreakDepth: DEFAULT_LINE_BREAK_DEPTH,
	reversalBoxes: DEFAULT_REVERSAL_BOXES,
	kagiMultiple: 2,
}

export const reshape = (
	bars: readonly Bar[],
	type: string,
	step: number,
	params: SyntheticParams = DEFAULT_SYNTHETIC,
): readonly Bar[] => {
	const box = () => brickSize(bars, params.atrLength)
	if (type === 'renko') return renko(bars, step, box())
	if (type === 'linebreak') return lineBreak(bars, params.lineBreakDepth)
	if (type === 'range') return rangeBars(bars, box())
	if (type === 'kagi') return kagi(bars, box() * params.kagiMultiple)
	if (type === 'pointfigure') return pointFigure(bars, box(), params.reversalBoxes)
	return bars
}
