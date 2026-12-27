import { constrainAnchors } from '@nkedge/script'
import type { AnchorLock } from '@nkedge/script'
import type { IChartApi, ISeriesApi, Logical, SeriesType } from 'lightweight-charts'

import { shiftAnchors } from '../drawings/move-anchors'
import { logicalToTime, snapToBar, timeToLogical } from '../drawings/time-axis'
import type { TimeAxis } from '../drawings/time-axis'
import type { Bar } from '../engine/bar'

import type { DrawingsPrimitive, ObjectHit } from './drawing-primitive'
import type { ChartSpot } from './layer-types'
import { nearestLevel } from './magnet'
import type { MagnetMode } from './magnet'
import { PricePan } from './price-pan'

export type Anchors = Record<string, [number, number]>

export type ToolSeed = Readonly<Record<string, { bars: number; price: number }>>

export type Locks = Readonly<Record<string, AnchorLock>>

export type ToolSpec = {
	scriptId: string
	anchors: readonly string[]
	locks?: Locks
	seed?: ToolSeed
}

export type Draft = { id: string; scriptId: string; anchors: Anchors }

export type ControllerEvents = {
	draft: (draft: Draft | undefined) => void
	create: (scriptId: string, anchors: Anchors) => void
	change: (id: string, anchors: Anchors) => void
	select: (id: string | undefined) => void
	open: (id: string) => void
	remove: (id: string) => void
	finish: () => void
	zoomed: () => void
}

export type ZoomBox = { left: number; top: number; width: number; height: number }

export type TrackedDrawing = { anchors: Anchors; locks: Locks; locked: boolean }

type Gesture = { x: number; y: number; placedFirst: boolean }

type Drag = {
	id: string
	anchor: string | undefined
	startX: number
	startY: number
	startLogical: number
	startPrice: number
	origin: Anchors
	locks: Locks
	started: boolean
	hit: ObjectHit
}

type HoverState = 'pointer' | 'move' | 'grabbing' | 'ns-resize' | 'ew-resize'

const HOVER_ATTRIBUTE = 'data-nk-hover'
const NEW_DRAFT = 'draft'
const DOUBLE_PRESS = 400
const DRAG_THRESHOLD = 3
const DRAW_THRESHOLD = 10
const SAME_POINT = 3
const EDITABLE = 'input, textarea, select, [contenteditable="true"], .cm-editor'

const NOOP: ControllerEvents = {
	draft: () => undefined,
	create: () => undefined,
	change: () => undefined,
	select: () => undefined,
	open: () => undefined,
	remove: () => undefined,
	finish: () => undefined,
	zoomed: () => undefined,
}

const copy = (anchors: Anchors): Anchors =>
	Object.fromEntries(Object.entries(anchors).map(([name, point]) => [name, [...point]]))

export class DrawingController {
	private readonly chart: IChartApi
	private readonly element: HTMLElement
	private series: ISeriesApi<SeriesType> | undefined
	private primitive: DrawingsPrimitive | undefined
	private axis: TimeAxis = { times: [], step: 60 }
	private bars: readonly Bar[] = []
	private magnet: MagnetMode = 'off'
	private magnetRange = 0
	private extras: (time: number) => readonly number[] = () => []
	private stay = false
	private eraser = false
	private demonstration = false
	private zoom = false
	private zoomStart: { x: number; y: number } | undefined
	private zoomListener: ((box: ZoomBox | undefined) => void) | undefined
	private tool: ToolSpec | undefined
	private placed: [number, number][] = []
	private gesture: Gesture | undefined
	private drag: Drag | undefined
	private pointer: { x: number; y: number } | undefined
	private hoverState: HoverState | undefined
	private lastPress: { id: string; at: number } | undefined
	private tracked = new Map<string, TrackedDrawing>()
	private selected: string | undefined
	private events: ControllerEvents = NOOP
	private readonly pan: PricePan
	private panListener: (() => void) | undefined

	constructor(chart: IChartApi) {
		this.chart = chart
		this.element = chart.chartElement()
		this.pan = new PricePan(chart, () => this.panListener?.())
		this.element.addEventListener('pointerdown', this.onDown, true)
		this.element.addEventListener('pointermove', this.onMove)
		this.element.addEventListener('pointerup', this.onUp)
		this.element.addEventListener('pointercancel', this.onCancel)
		this.element.addEventListener('pointerleave', this.onLeave)
		window.addEventListener('keydown', this.onKey)
	}

	on(events: ControllerEvents): void {
		this.events = events
	}

	attach(series: ISeriesApi<SeriesType>, primitive: DrawingsPrimitive): void {
		this.series = series
		this.primitive = primitive
	}

	setAxis(axis: TimeAxis): void {
		this.axis = axis
	}

	setBars(bars: readonly Bar[]): void {
		this.bars = bars
	}

	setMagnet(mode: MagnetMode, range: number): void {
		this.magnet = mode
		this.magnetRange = range
	}

	setSnapExtras(extras: (time: number) => readonly number[]): void {
		this.extras = extras
	}

	setStay(enabled: boolean): void {
		this.stay = enabled
	}

	setEraser(enabled: boolean): void {
		this.eraser = enabled
	}

	setDemonstration(enabled: boolean): void {
		this.demonstration = enabled
	}

	setZoom(enabled: boolean): void {
		this.zoom = enabled
		this.zoomStart = undefined
		this.zoomListener?.(undefined)
	}

	onZoomBox(listener: (box: ZoomBox | undefined) => void): void {
		this.zoomListener = listener
	}

	setTracked(items: ReadonlyMap<string, TrackedDrawing>): void {
		this.tracked = new Map(items)
	}

	setSelected(id: string | undefined): void {
		this.selected = id
	}

	setTool(tool: ToolSpec | undefined): void {
		this.tool = tool
		this.placed = []
		this.gesture = undefined
		this.events.draft(undefined)
	}

	dispose(): void {
		this.element.removeEventListener('pointerdown', this.onDown, true)
		this.element.removeEventListener('pointermove', this.onMove)
		this.element.removeEventListener('pointerup', this.onUp)
		this.element.removeEventListener('pointercancel', this.onCancel)
		this.element.removeEventListener('pointerleave', this.onLeave)
		window.removeEventListener('keydown', this.onKey)
		this.pan.dispose()
	}

	onPan(listener: () => void): void {
		this.panListener = listener
	}

	private locate(event: PointerEvent | MouseEvent): { x: number; y: number } | undefined {
		const rect = this.element.getBoundingClientRect()
		const x = event.clientX - rect.left
		const y = event.clientY - rect.top
		const size = this.chart.paneSize(0)
		if (x < 0 || y < 0 || x > size.width || y > size.height) return undefined
		return { x, y }
	}

	spotAt(event: PointerEvent | MouseEvent): ChartSpot | undefined {
		const at = this.locate(event)
		return at && this.spotOf(at)
	}

	cursorSpot(): ChartSpot | undefined {
		const size = this.chart.paneSize(0)
		return this.spotOf(this.pointer ?? { x: size.width / 2, y: size.height / 2 })
	}

	nudged(drawing: TrackedDrawing, bars: number, pixels: number): Anchors | undefined {
		const price = Object.values(drawing.anchors)[0]?.[1]
		const y = price === undefined ? null : this.series?.priceToCoordinate(price)
		if (price === undefined || y == null) return undefined
		const target = pixels === 0 ? price : this.series?.coordinateToPrice(y + pixels)
		if (target == null) return undefined
		return constrainAnchors(
			shiftAnchors(drawing.anchors, this.axis, bars, target - price),
			drawing.locks,
		)
	}

	private spotOf(at: { x: number; y: number }): ChartSpot | undefined {
		const logical = this.logicalAt(at.x)
		const price = this.series?.coordinateToPrice(at.y)
		if (logical === undefined || price === null || price === undefined) return undefined
		const time = snapToBar(this.axis, logical)
		if (time === undefined) return undefined
		const drawing = this.primitive?.hit(at.x, at.y)?.id
		return { ...at, price, time, index: Math.round(logical), drawing }
	}

	private logicalAt(x: number): number | undefined {
		return this.chart.timeScale().coordinateToLogical(x) ?? undefined
	}

	private magnetize(logical: number, price: number, y: number): number {
		const series = this.series
		if (this.magnet === 'off' || !series) return price
		const bar = this.bars[Math.round(logical)]
		if (!bar) return price
		return nearestLevel(
			price,
			y,
			[bar.open, bar.high, bar.low, bar.close, ...this.extras(bar.time)],
			(level) => series.priceToCoordinate(level),
			this.magnet,
			this.magnetRange,
		)
	}

	private anchorAt(x: number, y: number): [number, number] | undefined {
		const logical = this.logicalAt(x)
		const price = this.series?.coordinateToPrice(y)
		if (logical === undefined || price === null || price === undefined) return undefined
		const time = snapToBar(this.axis, logical)
		if (time === undefined) return undefined
		return [time * 1000, this.magnetize(logical, price, y)]
	}

	private draftFrom(point: [number, number] | undefined): Draft | undefined {
		const tool = this.tool
		if (!tool || this.placed.length === 0 || !point) return undefined
		const anchors: Anchors = {}
		tool.anchors.forEach((name, index) => {
			anchors[name] = this.placed[index] ?? point
		})
		return { id: NEW_DRAFT, scriptId: tool.scriptId, anchors }
	}

	private createSeeded(tool: ToolSpec, seed: ToolSeed, origin: [number, number]): void {
		const range = this.chart.timeScale().getVisibleLogicalRange()
		const size = this.chart.paneSize(0)
		const top = this.series?.coordinateToPrice(0)
		const bottom = this.series?.coordinateToPrice(size.height)
		const originLogical = timeToLogical(this.axis, origin[0] / 1000)
		if (!range || top == null || bottom == null || originLogical === undefined) return
		const span = range.to - range.from
		const height = top - bottom
		const anchors: Anchors = {}
		tool.anchors.forEach((name, index) => {
			const offset = index === 0 ? undefined : seed[name]
			if (!offset) {
				anchors[name] = origin
				return
			}
			const time = logicalToTime(this.axis, Math.round(originLogical + offset.bars * span))
			anchors[name] = [(time ?? origin[0] / 1000) * 1000, origin[1] + offset.price * height]
		})
		this.events.create(tool.scriptId, constrainAnchors(anchors, tool.locks ?? {}))
		this.events.draft(undefined)
		if (!this.stay) this.events.finish()
	}

	private place(point: [number, number]): void {
		const tool = this.tool
		if (!tool) return
		const first = this.placed[0]
		if (first && this.placed.length + 1 >= tool.anchors.length && this.samePoint(first, point))
			return
		this.placed.push(point)
		if (this.placed.length < tool.anchors.length) {
			this.events.draft(this.draftFrom(point))
			return
		}
		const anchors: Anchors = {}
		tool.anchors.forEach((name, index) => {
			anchors[name] = this.placed[index] ?? point
		})
		this.placed = []
		this.events.create(tool.scriptId, anchors)
		this.events.draft(undefined)
		if (!this.stay) this.events.finish()
	}

	private screenOf(point: [number, number]): { x: number; y: number } | undefined {
		const logical = timeToLogical(this.axis, point[0] / 1000)
		if (logical === undefined) return undefined
		const x = this.chart.timeScale().logicalToCoordinate(logical as Logical)
		const y = this.series?.priceToCoordinate(point[1])
		return x == null || y == null ? undefined : { x, y }
	}

	private samePoint(a: [number, number], b: [number, number]): boolean {
		const from = this.screenOf(a)
		const to = this.screenOf(b)
		return (
			from !== undefined &&
			to !== undefined &&
			Math.hypot(from.x - to.x, from.y - to.y) < SAME_POINT
		)
	}

	private readonly onDown = (event: PointerEvent): void => {
		if (event.button !== 0) return
		const at = this.locate(event)
		if (!at) return
		if (this.demonstration) {
			event.preventDefault()
			event.stopPropagation()
			return
		}
		if (this.zoom) {
			event.preventDefault()
			event.stopPropagation()
			this.zoomStart = at
			this.element.setPointerCapture(event.pointerId)
			return
		}
		if (this.tool) {
			const point = this.anchorAt(at.x, at.y)
			if (!point) return
			event.preventDefault()
			event.stopPropagation()
			if (this.tool.seed && this.placed.length === 0) {
				this.createSeeded(this.tool, this.tool.seed, point)
				return
			}
			this.gesture = { x: at.x, y: at.y, placedFirst: this.placed.length === 0 }
			this.place(point)
			return
		}
		const hit = this.primitive?.hit(at.x, at.y)
		if (!hit) {
			if (this.selected !== undefined) this.events.select(undefined)
			if (!this.eraser) this.pan.begin(at.y)
			return
		}
		event.preventDefault()
		event.stopPropagation()
		const previous = this.lastPress
		this.lastPress = { id: hit.id, at: event.timeStamp }
		if (previous?.id === hit.id && event.timeStamp - previous.at < DOUBLE_PRESS) {
			this.lastPress = undefined
			this.events.select(hit.id)
			this.events.open(hit.id)
			return
		}
		if (this.eraser) {
			if (!this.tracked.get(hit.id)?.locked) this.events.remove(hit.id)
			return
		}
		this.events.select(hit.id)
		const found = this.tracked.get(hit.id)
		const logical = this.logicalAt(at.x)
		const price = this.series?.coordinateToPrice(at.y)
		if (
			!found ||
			found.locked ||
			logical === undefined ||
			price === null ||
			price === undefined
		)
			return
		this.element.setPointerCapture(event.pointerId)
		this.drag = {
			id: hit.id,
			anchor: hit.anchor,
			startX: at.x,
			startY: at.y,
			startLogical: logical,
			startPrice: price,
			origin: copy(found.anchors),
			locks: found.locks,
			started: false,
			hit,
		}
	}

	private clamped(event: PointerEvent): { x: number; y: number } {
		const rect = this.element.getBoundingClientRect()
		const size = this.chart.paneSize(0)
		return {
			x: Math.min(Math.max(event.clientX - rect.left, 0), size.width),
			y: Math.min(Math.max(event.clientY - rect.top, 0), size.height),
		}
	}

	private zoomBoxTo(end: { x: number; y: number }): ZoomBox | undefined {
		const start = this.zoomStart
		if (!start) return undefined
		return {
			left: Math.min(start.x, end.x),
			top: Math.min(start.y, end.y),
			width: Math.abs(end.x - start.x),
			height: Math.abs(end.y - start.y),
		}
	}

	private finishZoom(event: PointerEvent): void {
		const box = this.zoomBoxTo(this.clamped(event))
		this.zoomStart = undefined
		this.zoomListener?.(undefined)
		if (this.element.hasPointerCapture(event.pointerId)) {
			this.element.releasePointerCapture(event.pointerId)
		}
		if (box && box.width >= DRAW_THRESHOLD && box.height >= DRAW_THRESHOLD) {
			const from = this.logicalAt(box.left)
			const to = this.logicalAt(box.left + box.width)
			const high = this.series?.coordinateToPrice(box.top)
			const low = this.series?.coordinateToPrice(box.top + box.height)
			if (from !== undefined && to !== undefined && high != null && low != null) {
				this.chart.timeScale().setVisibleLogicalRange({ from, to })
				this.chart.priceScale('right').setVisibleRange({ from: low, to: high })
				this.events.zoomed()
			}
		}
		this.events.finish()
	}

	private setHover(state: HoverState | undefined, hit?: ObjectHit): void {
		this.primitive?.setHovered(hit)
		if (this.hoverState === state) return
		this.hoverState = state
		const row = this.element.querySelector('[data-nk-cursor]')
		if (!row) return
		if (state) row.setAttribute(HOVER_ATTRIBUTE, state)
		else row.removeAttribute(HOVER_ATTRIBUTE)
	}

	private hover(at: { x: number; y: number } | undefined): void {
		if (!at || this.tool || this.zoom || this.eraser || this.demonstration) {
			this.setHover(undefined)
			return
		}
		const hit = this.primitive?.hit(at.x, at.y)
		if (!hit) {
			this.setHover(undefined)
			return
		}
		this.setHover(this.hoverOf(hit), hit)
	}

	private hoverOf(hit: ObjectHit): HoverState {
		if (hit.anchor === undefined) return 'pointer'
		const axis = this.tracked.get(hit.id)?.locks[hit.anchor]?.axis
		return axis === 'price' ? 'ns-resize' : axis === 'time' ? 'ew-resize' : 'move'
	}

	private readonly onLeave = (): void => {
		this.pointer = undefined
		if (!this.drag) this.setHover(undefined)
	}

	private readonly onMove = (event: PointerEvent): void => {
		if (this.zoomStart) {
			this.zoomListener?.(this.zoomBoxTo(this.clamped(event)))
			return
		}
		const at = this.locate(event)
		this.pointer = at
		if (this.drag) {
			if (this.drag.started) this.setHover('grabbing', this.drag.hit)
			this.moveDrag(event)
			return
		}
		this.hover(at)
		if (!at || !this.tool || this.placed.length === 0) return
		this.events.draft(this.draftFrom(this.anchorAt(at.x, at.y)))
	}

	private moveDrag(event: PointerEvent): void {
		const drag = this.drag
		if (!drag) return
		const rect = this.element.getBoundingClientRect()
		const x = event.clientX - rect.left
		const y = event.clientY - rect.top
		if (!drag.started && Math.hypot(x - drag.startX, y - drag.startY) < DRAG_THRESHOLD) return
		drag.started = true
		const next = this.dragged(drag, x, y)
		if (next) this.events.draft({ id: drag.id, scriptId: '', anchors: next })
	}

	private dragged(drag: Drag, x: number, y: number): Anchors | undefined {
		if (drag.anchor !== undefined) {
			const point = this.anchorAt(x, y)
			return point
				? constrainAnchors({ ...copy(drag.origin), [drag.anchor]: point }, drag.locks)
				: undefined
		}
		const logical = this.logicalAt(x)
		const price = this.series?.coordinateToPrice(y)
		if (logical === undefined || price === null || price === undefined) return undefined
		const shift = Math.round(logical - drag.startLogical)
		const delta = price - drag.startPrice
		return constrainAnchors(shiftAnchors(drag.origin, this.axis, shift, delta), drag.locks)
	}

	private readonly onUp = (event: PointerEvent): void => {
		if (this.zoomStart) {
			this.finishZoom(event)
			return
		}
		const drag = this.drag
		if (drag) {
			this.drag = undefined
			if (this.element.hasPointerCapture(event.pointerId)) {
				this.element.releasePointerCapture(event.pointerId)
			}
			if (drag.started) {
				const rect = this.element.getBoundingClientRect()
				const next = this.dragged(drag, event.clientX - rect.left, event.clientY - rect.top)
				if (next) this.events.change(drag.id, next)
			}
			this.events.draft(undefined)
			this.hover(this.locate(event))
			return
		}
		const gesture = this.gesture
		this.gesture = undefined
		const at = this.locate(event)
		if (!gesture?.placedFirst || !at || !this.tool || this.placed.length !== 1) return
		if (Math.hypot(at.x - gesture.x, at.y - gesture.y) < DRAW_THRESHOLD) return
		const point = this.anchorAt(at.x, at.y)
		if (point) this.place(point)
	}

	private readonly onCancel = (): void => {
		this.drag = undefined
		this.setHover(undefined)
		this.gesture = undefined
		this.events.draft(undefined)
	}

	private readonly onKey = (event: KeyboardEvent): void => {
		const target = event.target
		if (target instanceof Element && target.closest(EDITABLE)) return
		if (event.key === 'Escape') {
			if (this.zoom) {
				this.zoomStart = undefined
				this.zoomListener?.(undefined)
				this.events.finish()
			} else if (this.tool) {
				this.placed = []
				this.events.draft(undefined)
				this.events.finish()
			} else if (this.selected !== undefined) {
				this.events.select(undefined)
			}
			return
		}
		if ((event.key === 'Delete' || event.key === 'Backspace') && this.selected !== undefined) {
			const found = this.tracked.get(this.selected)
			if (found && !found.locked) {
				event.preventDefault()
				this.events.remove(this.selected)
			}
		}
	}
}
