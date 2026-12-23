import type { LineStyle, MarkSize, NotePlace } from '@nkedge/script'

import type { DrawItemModel, DrawModel } from '../engine/render-model'

export type Point = { x: number; y: number }

export type Viewport = { width: number; height: number }

export type Projection = {
	viewport: Viewport | undefined
	x: (time: number) => number | undefined
	y: (price: number) => number | undefined
}

export type ArrowHead = { at: Point; angle: number }

export type LineShape = {
	kind: 'line'
	from: Point
	to: Point
	color: string
	width: number
	style: LineStyle
	heads: ArrowHead[]
}

export type BoxShape = {
	kind: 'box'
	left: number
	top: number
	right: number
	bottom: number
	color: string
	fill: string
	width: number
	style: LineStyle
}

export type EllipseShape = Omit<BoxShape, 'kind'> & { kind: 'ellipse' }

export type NoteShape = {
	kind: 'note'
	at: Point
	text: string
	color: string
	fill: string
	border: string
	size: number
	place: NotePlace
	rect: Rect
}

export type PathShape = {
	kind: 'path'
	points: Point[]
	closed: boolean
	color: string
	fill: string
	width: number
	style: LineStyle
}

export type CellShape = {
	kind: 'cell'
	rect: Rect
	text: string
	color: string
	fill: string
	border: string
	size: number
}

export type Shape = LineShape | BoxShape | EllipseShape | NoteShape | PathShape | CellShape

export type Rect = { left: number; top: number; right: number; bottom: number }

export const FONT_SIZES: Readonly<Record<MarkSize, number>> = {
	tiny: 9,
	small: 10,
	normal: 12,
	large: 16,
	huge: 22,
}

const FAR = 100_000
const NOTE_GAP = 6
const NOTE_PADDING = 6

const extended = (from: Point, to: Point, left: boolean, right: boolean): [Point, Point] => {
	const dx = to.x - from.x
	const dy = to.y - from.y
	const length = Math.hypot(dx, dy)
	if (length === 0 || (!left && !right)) return [from, to]
	const ordered = dx > 0 || (dx === 0 && dy >= 0)
	const scale = FAR / length
	const backward = ordered ? left : right
	const forward = ordered ? right : left
	return [
		backward ? { x: from.x - dx * scale, y: from.y - dy * scale } : from,
		forward ? { x: to.x + dx * scale, y: to.y + dy * scale } : to,
	]
}

const arrowHeads = (model: DrawModel, start: Point, end: Point): ArrowHead[] => {
	const forward = Math.atan2(end.y - start.y, end.x - start.x)
	const heads: ArrowHead[] = []
	if (model.arrow === 'end' || model.arrow === 'both') heads.push({ at: end, angle: forward })
	if (model.arrow === 'start' || model.arrow === 'both')
		heads.push({ at: start, angle: forward + Math.PI })
	return heads
}

const projectLine = (
	model: DrawModel,
	item: DrawItemModel,
	projection: Projection,
): LineShape | undefined => {
	const x1 = projection.x(item.time1)
	const y1 = projection.y(item.price1)
	const x2 = projection.x(item.time2)
	const y2 = projection.y(item.price2)
	if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined)
		return undefined
	const start = { x: x1, y: y1 }
	const end = { x: x2, y: y2 }
	const [from, to] = extended(
		start,
		end,
		model.extend === 'left' || model.extend === 'both',
		model.extend === 'right' || model.extend === 'both',
	)
	return {
		kind: 'line',
		from,
		to,
		color: item.color,
		width: model.width,
		style: model.style,
		heads: arrowHeads(model, start, end),
	}
}

const projectBox = (
	model: DrawModel,
	item: DrawItemModel,
	projection: Projection,
): BoxShape | EllipseShape | undefined => {
	const x1 = projection.x(item.time1)
	const y1 = projection.y(item.price1)
	const x2 = projection.x(item.time2)
	const y2 = projection.y(item.price2)
	if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined)
		return undefined
	const left = model.extend === 'left' || model.extend === 'both'
	const right = model.extend === 'right' || model.extend === 'both'
	return {
		kind: model.shape === 'ellipse' ? 'ellipse' : 'box',
		left: left ? -FAR : Math.min(x1, x2),
		right: right ? FAR : Math.max(x1, x2),
		top: Math.min(y1, y2),
		bottom: Math.max(y1, y2),
		color: item.color,
		fill: item.fill,
		width: model.width,
		style: model.style,
	}
}

const projectNote = (
	model: DrawModel,
	item: DrawItemModel,
	projection: Projection,
): NoteShape | undefined => {
	const x = projection.x(item.time1)
	const y = projection.y(item.price1)
	if (x === undefined || y === undefined || item.text === '') return undefined
	const note = { at: { x, y }, text: item.text, size: FONT_SIZES[model.size], place: model.place }
	return {
		kind: 'note',
		...note,
		color: item.color,
		fill: item.fill,
		border: model.border,
		rect: noteRect(note, estimateTextWidth(note.text, note.size)),
	}
}

export const projectItem = (
	model: DrawModel,
	item: DrawItemModel,
	projection: Projection,
): Shape | undefined => {
	switch (model.shape) {
		case 'line':
			return projectLine(model, item, projection)
		case 'box':
		case 'ellipse':
			return projectBox(model, item, projection)
		default:
			return projectNote(model, item, projection)
	}
}

const projectPath = (model: DrawModel, projection: Projection): Shape[] => {
	const points = model.items.flatMap((item) => {
		const x = projection.x(item.time1)
		const y = projection.y(item.price1)
		return x === undefined || y === undefined ? [] : [{ x, y }]
	})
	const first = model.items[0]
	if (points.length < 2 || !first) return []
	return [
		{
			kind: 'path',
			points,
			closed: model.closed,
			color: first.color,
			fill: first.fill,
			width: model.width,
			style: model.style,
		},
	]
}

export const projectModel = (model: DrawModel, projection: Projection): Shape[] => {
	if (model.shape === 'path') return projectPath(model, projection)
	return model.items.flatMap((item) => {
		const shape = projectItem(model, item, projection)
		return shape ? [shape] : []
	})
}

const CELL_MARGIN = 8
const CELL_PADDING = 6

type Cell = { column: number; row: number; model: DrawModel; item: DrawItemModel }

const total = (sizes: Map<number, number>): number => [...sizes.values()].reduce((a, b) => a + b, 0)

const offset = (keys: number[], sizes: Map<number, number>, key: number): number =>
	keys.slice(0, keys.indexOf(key)).reduce((sum, item) => sum + (sizes.get(item) ?? 0), 0)

const layoutCorner = (cells: readonly Cell[], viewport: Viewport): CellShape[] => {
	const corner = cells[0]?.model.corner ?? 'topRight'
	const columns = [...new Set(cells.map((cell) => cell.column))].toSorted((a, b) => a - b)
	const rows = [...new Set(cells.map((cell) => cell.row))].toSorted((a, b) => a - b)
	const widths = new Map(columns.map((column) => [column, 0]))
	const heights = new Map(rows.map((row) => [row, 0]))
	for (const { column, row, model, item } of cells) {
		const size = FONT_SIZES[model.size]
		widths.set(
			column,
			Math.max(
				widths.get(column) ?? 0,
				estimateTextWidth(item.text, size) + CELL_PADDING * 2,
			),
		)
		heights.set(
			row,
			Math.max(
				heights.get(row) ?? 0,
				noteLineHeight(size) * noteLines(item.text).length + CELL_PADDING,
			),
		)
	}
	const width = total(widths)
	const height = total(heights)
	const left = corner.endsWith('Left')
		? CELL_MARGIN
		: corner.endsWith('Right')
			? viewport.width - CELL_MARGIN - width
			: (viewport.width - width) / 2
	const top = corner.startsWith('top')
		? CELL_MARGIN
		: corner.startsWith('bottom')
			? viewport.height - CELL_MARGIN - height
			: (viewport.height - height) / 2
	return cells.map(({ column, row, model, item }) => {
		const x = left + offset(columns, widths, column)
		const y = top + offset(rows, heights, row)
		return {
			kind: 'cell',
			rect: {
				left: x,
				top: y,
				right: x + (widths.get(column) ?? 0),
				bottom: y + (heights.get(row) ?? 0),
			},
			text: item.text,
			color: item.color,
			fill: item.fill,
			border: model.border,
			size: FONT_SIZES[model.size],
		}
	})
}

export const projectModels = (models: readonly DrawModel[], projection: Projection): Shape[] => {
	const corners = new Map<string, Map<string, Cell>>()
	const shapes: Shape[] = []
	for (const model of models) {
		if (model.shape !== 'cell') {
			shapes.push(...projectModel(model, projection))
			continue
		}
		for (const item of model.items) {
			const bucket = corners.get(model.corner) ?? new Map<string, Cell>()
			bucket.set(`${item.time1}:${item.price1}`, {
				column: item.time1,
				row: item.price1,
				model,
				item,
			})
			corners.set(model.corner, bucket)
		}
	}
	if (projection.viewport) {
		for (const cells of corners.values())
			shapes.push(...layoutCorner([...cells.values()], projection.viewport))
	}
	return shapes
}

export const noteLines = (text: string): string[] => text.split('\n')

export const noteLineHeight = (size: number): number => Math.round(size * 1.35)

export const estimateTextWidth = (text: string, size: number): number =>
	Math.max(...noteLines(text).map((line) => line.length)) * size * 0.6

type NoteFrame = Pick<NoteShape, 'at' | 'text' | 'size' | 'place'>

export const noteRect = (shape: NoteFrame, textWidth: number): Rect => {
	const width = textWidth + NOTE_PADDING * 2
	const height =
		noteLineHeight(shape.size) * noteLines(shape.text).length + (NOTE_PADDING - 2) * 2
	const { x, y } = shape.at
	switch (shape.place) {
		case 'left':
			return {
				left: x - NOTE_GAP - width,
				top: y - height / 2,
				right: x - NOTE_GAP,
				bottom: y + height / 2,
			}
		case 'above':
			return {
				left: x - width / 2,
				top: y - NOTE_GAP - height,
				right: x + width / 2,
				bottom: y - NOTE_GAP,
			}
		case 'below':
			return {
				left: x - width / 2,
				top: y + NOTE_GAP,
				right: x + width / 2,
				bottom: y + NOTE_GAP + height,
			}
		case 'center':
			return {
				left: x - width / 2,
				top: y - height / 2,
				right: x + width / 2,
				bottom: y + height / 2,
			}
		default:
			return {
				left: x + NOTE_GAP,
				top: y - height / 2,
				right: x + NOTE_GAP + width,
				bottom: y + height / 2,
			}
	}
}

export const distanceToSegment = (point: Point, from: Point, to: Point): number => {
	const dx = to.x - from.x
	const dy = to.y - from.y
	const squared = dx * dx + dy * dy
	if (squared === 0) return Math.hypot(point.x - from.x, point.y - from.y)
	const t = Math.max(
		0,
		Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / squared),
	)
	return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy))
}

const inside = (rect: Rect, point: Point, margin = 0): boolean =>
	point.x >= rect.left - margin &&
	point.x <= rect.right + margin &&
	point.y >= rect.top - margin &&
	point.y <= rect.bottom + margin

const isVisible = (color: string): boolean => !/,\s*0\)$/.test(color) && color !== 'transparent'

export const hitShape = (shape: Shape, point: Point, tolerance: number): boolean => {
	switch (shape.kind) {
		case 'line':
			return distanceToSegment(point, shape.from, shape.to) <= tolerance + shape.width / 2
		case 'box': {
			const rect = shape
			if (!inside(rect, point, tolerance)) return false
			if (isVisible(shape.fill)) return true
			const inner = {
				left: rect.left + tolerance,
				right: rect.right - tolerance,
				top: rect.top + tolerance,
				bottom: rect.bottom - tolerance,
			}
			return !inside(inner, point)
		}
		case 'ellipse': {
			const rx = (shape.right - shape.left) / 2
			const ry = (shape.bottom - shape.top) / 2
			if (rx <= 0 || ry <= 0) return false
			const dx = (point.x - (shape.left + shape.right) / 2) / (rx + tolerance)
			const dy = (point.y - (shape.top + shape.bottom) / 2) / (ry + tolerance)
			const outer = dx * dx + dy * dy
			if (outer > 1) return false
			if (isVisible(shape.fill)) return true
			const ix = (point.x - (shape.left + shape.right) / 2) / Math.max(rx - tolerance, 1)
			const iy = (point.y - (shape.top + shape.bottom) / 2) / Math.max(ry - tolerance, 1)
			return ix * ix + iy * iy >= 1
		}
		case 'path':
			return shape.points.some(
				(from, index) =>
					distanceToSegment(point, from, shape.points[index + 1] ?? from) <=
					tolerance + shape.width / 2,
			)
		case 'cell':
			return inside(shape.rect, point)
		default:
			return inside(shape.rect, point, 2)
	}
}

export type TextMeasure = (line: string, size: number) => number

const NOTE_SPACING = 2

const shiftRect = (rect: Rect, dx: number, dy: number): Rect => ({
	left: rect.left + dx,
	top: rect.top + dy,
	right: rect.right + dx,
	bottom: rect.bottom + dy,
})

const overlaps = (a: Rect, b: Rect): boolean =>
	a.left < b.right + NOTE_SPACING &&
	b.left < a.right + NOTE_SPACING &&
	a.top < b.bottom + NOTE_SPACING &&
	b.top < a.bottom + NOTE_SPACING

const intoRange = (low: number, high: number, size: number): number => {
	if (high - low >= size || low < 0) return -low
	return high > size ? size - high : 0
}

const visibleIn = (rect: Rect, viewport: Viewport): boolean =>
	rect.right > 0 && rect.left < viewport.width && rect.bottom > 0 && rect.top < viewport.height

const fitted = (rect: Rect, viewport: Viewport): Rect =>
	shiftRect(
		rect,
		intoRange(rect.left, rect.right, viewport.width),
		intoRange(rect.top, rect.bottom, viewport.height),
	)

const freeSpot = (
	rect: Rect,
	placed: readonly Rect[],
	viewport: Viewport,
	upward: boolean,
): Rect => {
	const near = placed.filter(
		(other) => rect.left < other.right + NOTE_SPACING && other.left < rect.right + NOTE_SPACING,
	)
	const offsets = [
		0,
		...near.flatMap((other) => [
			other.top - NOTE_SPACING - rect.bottom,
			other.bottom + NOTE_SPACING - rect.top,
		]),
	].toSorted((a, b) => Math.abs(a) - Math.abs(b) || (upward ? a - b : b - a))
	for (const shift of offsets) {
		const candidate = shiftRect(rect, 0, shift)
		if (candidate.top < 0 || candidate.bottom > viewport.height) continue
		if (!near.some((other) => overlaps(candidate, other))) return candidate
	}
	return rect
}

const OPPOSITE: Partial<Record<NotePlace, NotePlace>> = {
	left: 'right',
	right: 'left',
	above: 'below',
	below: 'above',
}

const overflows = (rect: Rect, viewport: Viewport): boolean =>
	rect.left < 0 || rect.top < 0 || rect.right > viewport.width || rect.bottom > viewport.height

const flipped = (shape: NoteShape, rect: Rect, width: number, viewport: Viewport): Rect => {
	const place = OPPOSITE[shape.place]
	if (!place || !overflows(rect, viewport)) return rect
	const other = noteRect({ ...shape, place }, width)
	return overflows(other, viewport) ? rect : other
}

export const placeNotes = (
	shapes: readonly Shape[],
	viewport: Viewport,
	measure: TextMeasure,
): Shape[] => {
	const placed: Rect[] = []
	return shapes.map((shape) => {
		if (shape.kind !== 'note') return shape
		const width = Math.max(...noteLines(shape.text).map((line) => measure(line, shape.size)))
		const rect = flipped(shape, noteRect(shape, width), width, viewport)
		if (!visibleIn(rect, viewport)) return { ...shape, rect }
		const spot = freeSpot(fitted(rect, viewport), placed, viewport, shape.place === 'above')
		placed.push(spot)
		return { ...shape, rect: spot }
	})
}
