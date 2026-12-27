import type {
	IChartApiBase,
	IPrimitivePaneRenderer,
	ISeriesApi,
	ISeriesPrimitive,
	SeriesAttachedParameter,
	SeriesType,
	Logical,
	PrimitiveHoveredItem,
} from 'lightweight-charts'

import {
	distanceToSegment,
	estimateTextWidth,
	hitShape,
	noteLineHeight,
	noteLines,
	placeNotes,
	projectModels,
} from '../drawings/geometry'
import type { ArrowHead, Point, Projection, Shape } from '../drawings/geometry'
import { timeToLogical } from '../drawings/time-axis'
import type { TimeAxis } from '../drawings/time-axis'
import type { DrawModel } from '../engine/render-model'

export type ChartObjectAnchor = {
	name: string
	time: number
	price: number
	axis?: 'price' | 'time' | undefined
}

export type ChartObject = {
	id: string
	models: readonly DrawModel[]
	anchors: readonly ChartObjectAnchor[]
	selected: boolean
}

export type ObjectHit = { id: string; anchor: string | undefined }

type Target = Parameters<IPrimitivePaneRenderer['draw']>[0]

type Attached = {
	chart: IChartApiBase
	series: ISeriesApi<SeriesType>
	requestUpdate: () => void
}

const DASHES: Readonly<Record<string, number[]>> = { solid: [], dashed: [6, 4], dotted: [2, 3] }
const NOTE_RADIUS = 4

export type DrawingStyle = {
	handleSize: number
	handleReach: number
	lineReach: number
	accent: string
	surface: string
	ink: string
	font: string
}

const noteFont = (size: number, family: string): string => `500 ${size}px ${family}`

const measurer = (): ((line: string, size: number, family: string) => number) => {
	const context =
		typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
	const widths = new Map<string, number>()
	return (line, size, family) => {
		const key = `${family}|${size}|${line}`
		const known = widths.get(key)
		if (known !== undefined) return known
		if (widths.size > 4000) widths.clear()
		let width = estimateTextWidth(line, size)
		if (context) {
			context.font = noteFont(size, family)
			width = context.measureText(line).width || width
		}
		widths.set(key, width)
		return width
	}
}

const measureLine = measurer()

export class DrawingsPrimitive implements ISeriesPrimitive {
	private readonly styleOf: () => DrawingStyle

	constructor(styleOf: () => DrawingStyle) {
		this.styleOf = styleOf
	}

	private get style(): DrawingStyle {
		return this.styleOf()
	}

	private readonly painted = new Set<() => void>()
	private attachedTo: Attached | undefined
	private objects: readonly ChartObject[] = []
	private axis: TimeAxis = { times: [], step: 60 }
	private hovered: ObjectHit | undefined

	attached(parameter: SeriesAttachedParameter): void {
		this.attachedTo = {
			chart: parameter.chart,
			series: parameter.series,
			requestUpdate: parameter.requestUpdate,
		}
	}

	detached(): void {
		this.attachedTo = undefined
	}

	setObjects(objects: readonly ChartObject[]): void {
		this.objects = objects
		this.attachedTo?.requestUpdate()
	}

	refresh(): void {
		this.attachedTo?.requestUpdate()
	}

	setAxis(axis: TimeAxis): void {
		this.axis = axis
		this.attachedTo?.requestUpdate()
	}

	setHovered(hit: ObjectHit | undefined): void {
		if (this.hovered?.id === hit?.id && this.hovered?.anchor === hit?.anchor) return
		this.hovered = hit
		this.attachedTo?.requestUpdate()
	}

	onPaint(listener: () => void): () => void {
		this.painted.add(listener)
		return () => {
			this.painted.delete(listener)
		}
	}

	updateAllViews(): void {
		for (const listener of this.painted) listener()
	}

	paneViews() {
		return [
			{
				zOrder: () => 'top' as const,
				renderer: (): IPrimitivePaneRenderer => ({
					draw: (target) => this.paint(target),
				}),
			},
		]
	}

	hitTest(x: number, y: number): PrimitiveHoveredItem | null {
		const found = this.hit(x, y)
		if (!found) return null
		return {
			cursorStyle: this.cursorOf(found),
			externalId: found.id,
			zOrder: 'top',
		}
	}

	private cursorOf(found: ObjectHit): 'pointer' | 'move' | 'ns-resize' | 'ew-resize' {
		if (found.anchor === undefined) return 'pointer'
		const axis = this.objects
			.find((object) => object.id === found.id)
			?.anchors.find((anchor) => anchor.name === found.anchor)?.axis
		return axis === 'price' ? 'ns-resize' : axis === 'time' ? 'ew-resize' : 'move'
	}

	hit(x: number, y: number): ObjectHit | undefined {
		const projection = this.projection()
		if (!projection) return undefined
		const point = { x, y }
		for (let index = this.objects.length - 1; index >= 0; index -= 1) {
			const object = this.objects[index]
			if (object && (object.selected || object.id === this.hovered?.id)) {
				const handle = this.hitAnchor(object, projection, point)
				if (handle) return { id: object.id, anchor: handle }
			}
		}
		for (let index = this.objects.length - 1; index >= 0; index -= 1) {
			const object = this.objects[index]
			if (!object) continue
			const shapes = this.shapesOf(object, projection)
			if (shapes.some((shape) => hitShape(shape, point, this.style.lineReach))) {
				return { id: object.id, anchor: undefined }
			}
		}
		return undefined
	}

	private shapesOf(object: ChartObject, projection: Projection): Shape[] {
		const revealed = object.selected || object.id === this.hovered?.id
		const shapes = projectModels(
			object.models.filter((model) => revealed || !model.detail),
			projection,
		)
		const family = this.style.font
		return projection.viewport
			? placeNotes(shapes, projection.viewport, (line, size) =>
					measureLine(line, size, family),
				)
			: shapes
	}

	private projection(): Projection | undefined {
		const attached = this.attachedTo
		if (!attached || this.axis.times.length === 0) return undefined
		const { chart, series } = attached
		const timeScale = chart.timeScale()
		const pane = series.getPane()
		return {
			viewport: { width: timeScale.width(), height: pane.getHeight() },
			x: (time) => {
				const logical = timeToLogical(this.axis, time)
				if (logical === undefined) return undefined
				const low = Math.floor(logical)
				const from = timeScale.logicalToCoordinate(low as Logical)
				if (from === null || logical === low) return from ?? undefined
				const to = timeScale.logicalToCoordinate((low + 1) as Logical)
				return to === null ? from : from + (to - from) * (logical - low)
			},
			y: (price) => series.priceToCoordinate(price) ?? undefined,
		}
	}

	private anchorPoints(
		object: ChartObject,
		projection: Projection,
	): { name: string; point: Point; axis: ChartObjectAnchor['axis'] }[] {
		return object.anchors.flatMap((anchor) => {
			const x = projection.x(anchor.time)
			const y = projection.y(anchor.price)
			return x === undefined || y === undefined
				? []
				: [{ name: anchor.name, point: { x, y }, axis: anchor.axis }]
		})
	}

	private hitAnchor(
		object: ChartObject,
		projection: Projection,
		point: Point,
	): string | undefined {
		const candidates = this.anchorPoints(object, projection)
			.map((item) => ({
				name: item.name,
				distance: distanceToSegment(point, item.point, item.point),
			}))
			.filter((item) => item.distance <= this.style.handleReach)
			.toSorted((a, b) => a.distance - b.distance)
		return candidates[0]?.name
	}

	private paint(target: Target): void {
		const projection = this.projection()
		if (!projection) return
		target.useMediaCoordinateSpace(({ context }) => {
			for (const object of this.objects) {
				for (const shape of this.shapesOf(object, projection)) {
					paintShape(context, shape, this.style.font)
				}
				const hovering = object.id === this.hovered?.id
				if (!object.selected && !hovering) continue
				for (const { name, point, axis } of this.anchorPoints(object, projection)) {
					paintHandle(
						context,
						this.style,
						point,
						axis !== undefined,
						object.selected,
						hovering && this.hovered?.anchor === name,
					)
				}
			}
		})
	}
}

const paintShape = (context: CanvasRenderingContext2D, shape: Shape, family: string): void => {
	context.save()
	switch (shape.kind) {
		case 'line':
			context.strokeStyle = shape.color
			context.lineWidth = shape.width
			context.setLineDash(DASHES[shape.style] ?? [])
			context.beginPath()
			context.moveTo(shape.from.x, shape.from.y)
			context.lineTo(shape.to.x, shape.to.y)
			context.stroke()
			context.setLineDash([])
			context.fillStyle = shape.color
			for (const head of shape.heads) paintHead(context, head, shape.width)
			break
		case 'ellipse':
			context.beginPath()
			context.ellipse(
				(shape.left + shape.right) / 2,
				(shape.top + shape.bottom) / 2,
				Math.max((shape.right - shape.left) / 2, 0),
				Math.max((shape.bottom - shape.top) / 2, 0),
				0,
				0,
				Math.PI * 2,
			)
			context.fillStyle = shape.fill
			context.fill()
			context.strokeStyle = shape.color
			context.lineWidth = shape.width
			context.setLineDash(DASHES[shape.style] ?? [])
			context.stroke()
			break
		case 'box':
			context.fillStyle = shape.fill
			context.fillRect(
				shape.left,
				shape.top,
				shape.right - shape.left,
				shape.bottom - shape.top,
			)
			context.strokeStyle = shape.color
			context.lineWidth = shape.width
			context.setLineDash(DASHES[shape.style] ?? [])
			context.strokeRect(
				shape.left,
				shape.top,
				shape.right - shape.left,
				shape.bottom - shape.top,
			)
			break
		case 'path': {
			const [first, ...rest] = shape.points
			if (!first) break
			context.beginPath()
			context.moveTo(first.x, first.y)
			for (const next of rest) context.lineTo(next.x, next.y)
			if (shape.closed) context.closePath()
			context.fillStyle = shape.fill
			context.fill()
			context.strokeStyle = shape.color
			context.lineWidth = shape.width
			context.setLineDash(DASHES[shape.style] ?? [])
			context.lineJoin = 'round'
			context.stroke()
			break
		}
		case 'cell': {
			const { rect } = shape
			context.fillStyle = shape.fill
			context.fillRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top)
			if (shape.border !== 'rgba(0, 0, 0, 0)') {
				context.strokeStyle = shape.border
				context.lineWidth = 1
				context.strokeRect(
					rect.left,
					rect.top,
					rect.right - rect.left,
					rect.bottom - rect.top,
				)
			}
			context.font = noteFont(shape.size, family)
			context.textBaseline = 'middle'
			context.textAlign = 'center'
			context.fillStyle = shape.color
			const lines = noteLines(shape.text)
			const step = noteLineHeight(shape.size)
			const first = (rect.top + rect.bottom) / 2 - (step * (lines.length - 1)) / 2
			lines.forEach((line, index) =>
				context.fillText(line, (rect.left + rect.right) / 2, first + index * step),
			)
			break
		}
		default: {
			context.font = noteFont(shape.size, family)
			context.textBaseline = 'middle'
			context.textAlign = 'center'
			const lines = noteLines(shape.text)
			const { rect } = shape
			context.fillStyle = shape.fill
			context.beginPath()
			context.roundRect(
				rect.left,
				rect.top,
				rect.right - rect.left,
				rect.bottom - rect.top,
				NOTE_RADIUS,
			)
			context.fill()
			if (shape.border !== 'rgba(0, 0, 0, 0)') {
				context.strokeStyle = shape.border
				context.lineWidth = 1
				context.stroke()
			}
			context.fillStyle = shape.color
			const step = noteLineHeight(shape.size)
			const middle = (rect.top + rect.bottom) / 2
			const first = middle - (step * (lines.length - 1)) / 2
			const centerX = (rect.left + rect.right) / 2
			lines.forEach((line, index) => context.fillText(line, centerX, first + index * step))
		}
	}
	context.restore()
}

const paintHead = (context: CanvasRenderingContext2D, head: ArrowHead, width: number): void => {
	const size = 8 + width * 2
	context.save()
	context.translate(head.at.x, head.at.y)
	context.rotate(head.angle)
	context.beginPath()
	context.moveTo(0, 0)
	context.lineTo(-size, -size / 2.4)
	context.lineTo(-size, size / 2.4)
	context.closePath()
	context.fill()
	context.restore()
}

const paintHandle = (
	context: CanvasRenderingContext2D,
	style: DrawingStyle,
	point: Point,
	square: boolean,
	selected: boolean,
	active: boolean,
): void => {
	const radius = active ? style.handleSize + 2 : style.handleSize
	context.save()
	context.beginPath()
	if (square) context.rect(point.x - radius, point.y - radius, radius * 2, radius * 2)
	else context.arc(point.x, point.y, radius, 0, Math.PI * 2)
	context.fillStyle = selected ? style.ink : active ? style.accent : style.surface
	context.fill()
	context.lineWidth = 2
	context.strokeStyle = style.accent
	context.stroke()
	context.restore()
}
