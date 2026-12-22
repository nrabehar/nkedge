import type {
	DrawArrow,
	DrawExtend,
	DrawKind,
	LineStyle,
	MarkPlace,
	MarkShape,
	MarkSize,
	NotePlace,
	Output,
	SeriesStyle,
	TableCorner,
	CandleStyle,
} from '@nkedge/script'

import { rgbaToCss } from './colors'

export type PointModel = { time: number; value?: number; color?: string }

export type LineModel = {
	kind: 'line'
	id: number
	title: string
	style: SeriesStyle
	width: number
	color: string
	points: PointModel[]
}

export type LevelModel = {
	kind: 'level'
	id: number
	title: string
	price: number
	color: string
	style: LineStyle
	width: number
}

export type BandFade = 'none' | 'down' | 'up'

export type BandSegment = {
	time: number
	upper: number
	lower: number
	color: string
	fade: BandFade
}

export type BandModel = {
	kind: 'band'
	id: number
	title: string
	color: string
	segments: BandSegment[]
}

export type ShadeRange = { from: number; to: number; color: string }

export type ShadeModel = {
	kind: 'shade'
	id: number
	title: string
	ranges: ShadeRange[]
}

export type CandlePoint = {
	time: number
	open: number
	high: number
	low: number
	close: number
	color: string
	wick: string
	border: string
}

export type CandleModel = {
	kind: 'candle'
	id: number
	title: string
	style: CandleStyle
	color: string
	points: CandlePoint[]
}

export type PaintbarModel = {
	kind: 'paintbar'
	id: number
	title: string
	colors: ReadonlyMap<number, string>
}

export type MarkerModel = {
	time: number
	shape: MarkShape
	place: MarkPlace
	color: string
	text: string
	textColor: string
	size: MarkSize
}

export type MarkModel = {
	kind: 'mark'
	id: number
	title: string
	markers: MarkerModel[]
}

export type DrawItemModel = {
	time1: number
	price1: number
	time2: number
	price2: number
	color: string
	fill: string
	text: string
}

export type DrawModel = {
	kind: 'draw'
	id: number
	title: string
	shape: DrawKind
	border: string
	detail: boolean
	width: number
	style: LineStyle
	extend: DrawExtend
	arrow: DrawArrow
	size: MarkSize
	place: NotePlace
	corner: TableCorner
	closed: boolean
	items: DrawItemModel[]
}

export type RenderModel =
	| LineModel
	| LevelModel
	| BandModel
	| ShadeModel
	| CandleModel
	| PaintbarModel
	| MarkModel
	| DrawModel

export const timeAt = (
	times: readonly number[],
	index: number,
	step: number,
): number | undefined => {
	if (index < 0) return undefined
	const known = times[index]
	if (known !== undefined) return known
	const last = times[times.length - 1]
	return last === undefined ? undefined : last + (index - (times.length - 1)) * step
}

const finite = (value: number | undefined): value is number =>
	value !== undefined && Number.isFinite(value)

const lineModel = (
	output: Extract<Output, { kind: 'series' }>,
	times: readonly number[],
	step: number,
): LineModel => {
	const base = rgbaToCss(output.color)
	const points: PointModel[] = []
	output.values.forEach((value, index) => {
		const time = timeAt(times, index + output.offset, step)
		if (time === undefined) return
		const colorValue = output.colors[index]
		const color = colorValue === undefined ? base : rgbaToCss(colorValue)
		const point: PointModel = { time }
		if (finite(value)) {
			point.value = value
			if (color !== base) point.color = color
		}
		points.push(point)
	})
	return {
		kind: 'line',
		id: output.id,
		title: output.title,
		style: output.style,
		width: output.width,
		color: base,
		points,
	}
}

const bandModel = (
	output: Extract<Output, { kind: 'band' }>,
	times: readonly number[],
): BandModel => {
	const base = rgbaToCss(output.color)
	const segments: BandSegment[] = []
	times.forEach((time, index) => {
		const upper = output.upper[index]
		const lower = output.lower[index]
		if (!finite(upper) || !finite(lower)) return
		const colorValue = output.colors[index]
		segments.push({
			time,
			upper,
			lower,
			color: colorValue === undefined ? base : rgbaToCss(colorValue),
			fade: output.fade,
		})
	})
	return { kind: 'band', id: output.id, title: output.title, color: base, segments }
}

const shadeModel = (
	output: Extract<Output, { kind: 'shade' }>,
	times: readonly number[],
): ShadeModel => {
	const base = rgbaToCss(output.color)
	const ranges: ShadeRange[] = []
	let open: { from: number; color: string } | undefined
	let previous: number | undefined
	const close = () => {
		if (open && previous !== undefined) {
			ranges.push({ from: open.from, to: previous, color: open.color })
		}
		open = undefined
	}
	times.forEach((time, index) => {
		if (output.active[index] !== true) {
			close()
			previous = time
			return
		}
		const colorValue = output.colors[index]
		const color = colorValue === undefined ? base : rgbaToCss(colorValue)
		if (open && open.color !== color) close()
		open ??= { from: time, color }
		previous = time
	})
	close()
	return { kind: 'shade', id: output.id, title: output.title, ranges }
}

const candleModel = (
	output: Extract<Output, { kind: 'candle' }>,
	times: readonly number[],
): CandleModel => {
	const base = rgbaToCss(output.color)
	const wick = rgbaToCss(output.wick)
	const border = rgbaToCss(output.border)
	const points: CandlePoint[] = []
	times.forEach((time, index) => {
		const open = output.open[index]
		const high = output.high[index]
		const low = output.low[index]
		const close = output.close[index]
		if (!finite(open) || !finite(high) || !finite(low) || !finite(close)) return
		const color = output.colors[index]
		const wickColor = output.wicks[index]
		const borderColor = output.borders[index]
		points.push({
			time,
			open,
			high,
			low,
			close,
			color: color === undefined ? base : rgbaToCss(color),
			wick: wickColor === undefined ? wick : rgbaToCss(wickColor),
			border: borderColor === undefined ? border : rgbaToCss(borderColor),
		})
	})
	return {
		kind: 'candle',
		id: output.id,
		title: output.title,
		style: output.style,
		color: base,
		points,
	}
}

const paintbarModel = (
	output: Extract<Output, { kind: 'paintbar' }>,
	times: readonly number[],
): PaintbarModel => {
	const base = rgbaToCss(output.color)
	const colors = new Map<number, string>()
	times.forEach((time, index) => {
		if (output.active[index] !== true) return
		const colorValue = output.colors[index]
		colors.set(time, colorValue === undefined ? base : rgbaToCss(colorValue))
	})
	return { kind: 'paintbar', id: output.id, title: output.title, colors }
}

const markModel = (
	output: Extract<Output, { kind: 'mark' }>,
	times: readonly number[],
): MarkModel => {
	const base = rgbaToCss(output.color)
	const markers: MarkerModel[] = []
	for (const bar of output.bars) {
		const time = times[bar]
		if (time === undefined) continue
		const colorValue = output.colors[bar]
		markers.push({
			time,
			shape: output.shape,
			place: output.place,
			color: colorValue === undefined ? base : rgbaToCss(colorValue),
			text: output.text,
			textColor: rgbaToCss(output.textColor),
			size: output.size,
		})
	}
	return { kind: 'mark', id: output.id, title: output.title, markers }
}

const drawModel = (output: Extract<Output, { kind: 'draw' }>): DrawModel => {
	const base = rgbaToCss(output.color)
	const fill = rgbaToCss(output.fill)
	const grid = output.shape === 'cell'
	return {
		kind: 'draw',
		id: output.id,
		title: output.title,
		shape: output.shape,
		border: rgbaToCss(output.border),
		detail: output.detail,
		width: output.width,
		style: output.style,
		extend: output.extend,
		arrow: output.arrow,
		size: output.size,
		place: output.place,
		corner: output.corner,
		closed: output.closed,
		items: output.items.map((item) => ({
			time1: grid ? item.x1 : item.x1 / 1000,
			price1: item.y1,
			time2: grid ? item.x2 : item.x2 / 1000,
			price2: item.y2,
			color: item.color === undefined ? base : rgbaToCss(item.color),
			fill: item.fill === undefined ? fill : rgbaToCss(item.fill),
			text: item.text,
		})),
	}
}

export const buildRenderModels = (
	outputs: readonly Output[],
	times: readonly number[],
	step: number,
): RenderModel[] =>
	outputs.map((output): RenderModel => {
		switch (output.kind) {
			case 'series':
				return lineModel(output, times, step)
			case 'level':
				return {
					kind: 'level',
					id: output.id,
					title: output.title,
					price: output.price,
					color: rgbaToCss(output.color),
					style: output.style,
					width: output.width,
				}
			case 'band':
				return bandModel(output, times)
			case 'shade':
				return shadeModel(output, times)
			case 'candle':
				return candleModel(output, times)
			case 'paintbar':
				return paintbarModel(output, times)
			case 'draw':
				return drawModel(output)
			default:
				return markModel(output, times)
		}
	})
