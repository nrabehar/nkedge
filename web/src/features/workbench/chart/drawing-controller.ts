import type { IChartApi, ISeriesApi, SeriesType } from 'lightweight-charts'

import { logicalToTime, snapToBar, timeToLogical } from '../drawings/time-axis'
import type { TimeAxis } from '../drawings/time-axis'
import type { Bar } from '../engine/bar'

import type { DrawingsPrimitive } from './drawing-primitive'

export type Anchors = Record<string, [number, number]>

export type ToolSpec = { scriptId: string; anchors: readonly string[] }

export type Draft = { id: string; scriptId: string; anchors: Anchors }

export type ControllerEvents = {
	draft: (draft: Draft | undefined) => void
	create: (scriptId: string, anchors: Anchors) => void
	change: (id: string, anchors: Anchors) => void
	select: (id: string | undefined) => void
	open: (id: string) => void
	remove: (id: string) => void
	finish: () => void
}

type Tracked = { anchors: Anchors; locked: boolean }

type Gesture = { x: number; y: number; placedFirst: boolean }

type Drag = {
	id: string
	anchor: string | undefined
	startX: number
	startY: number
	startLogical: number
	startPrice: number
	origin: Anchors
	started: boolean
}

const NEW_DRAFT = 'draft'
const DOUBLE_PRESS = 400
const DRAG_THRESHOLD = 3
const DRAW_THRESHOLD = 6
const MAGNET_RANGE = 40
const EDITABLE = 'input, textarea, select, [contenteditable="true"], .cm-editor'

const NOOP: ControllerEvents = {
	draft: () => undefined,
	create: () => undefined,
	change: () => undefined,
	select: () => undefined,
	open: () => undefined,
	remove: () => undefined,
	finish: () => undefined,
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
	private magnet = false
	private tool: ToolSpec | undefined
	private placed: [number, number][] = []
	private gesture: Gesture | undefined
	private drag: Drag | undefined
	private lastPress: { id: string; at: number } | undefined
	private tracked = new Map<string, Tracked>()
	private selected: string | undefined
	private events: ControllerEvents = NOOP

	constructor(chart: IChartApi) {
		this.chart = chart
		this.element = chart.chartElement()
		this.element.addEventListener('pointerdown', this.onDown, true)
		this.element.addEventListener('pointermove', this.onMove)
		this.element.addEventListener('pointerup', this.onUp)
		this.element.addEventListener('pointercancel', this.onCancel)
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

	setMagnet(enabled: boolean): void {
		this.magnet = enabled
	}

	setTracked(items: ReadonlyMap<string, Tracked>): void {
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
		window.removeEventListener('keydown', this.onKey)
	}

	private locate(event: PointerEvent | MouseEvent): { x: number; y: number } | undefined {
		const rect = this.element.getBoundingClientRect()
		const x = event.clientX - rect.left
		const y = event.clientY - rect.top
		const size = this.chart.paneSize(0)
		if (x < 0 || y < 0 || x > size.width || y > size.height) return undefined
		return { x, y }
	}

	private logicalAt(x: number): number | undefined {
		return this.chart.timeScale().coordinateToLogical(x) ?? undefined
	}

	private magnetize(logical: number, price: number, y: number): number {
		if (!this.magnet || !this.series) return price
		const bar = this.bars[Math.round(logical)]
		if (!bar) return price
		let best = price
		let bestDistance = MAGNET_RANGE
		for (const candidate of [bar.open, bar.high, bar.low, bar.close]) {
			const coordinate = this.series.priceToCoordinate(candidate)
			if (coordinate === null) continue
			const distance = Math.abs(coordinate - y)
			if (distance < bestDistance) {
				best = candidate
				bestDistance = distance
			}
		}
		return best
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

	private place(point: [number, number]): void {
		const tool = this.tool
		if (!tool) return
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
		this.events.finish()
	}

	private readonly onDown = (event: PointerEvent): void => {
		if (event.button !== 0) return
		const at = this.locate(event)
		if (!at) return
		if (this.tool) {
			const point = this.anchorAt(at.x, at.y)
			if (!point) return
			event.preventDefault()
			event.stopPropagation()
			this.gesture = { x: at.x, y: at.y, placedFirst: this.placed.length === 0 }
			this.place(point)
			return
		}
		const hit = this.primitive?.hit(at.x, at.y)
		if (!hit) {
			if (this.selected !== undefined) this.events.select(undefined)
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
			started: false,
		}
	}

	private readonly onMove = (event: PointerEvent): void => {
		const at = this.locate(event)
		if (this.drag) {
			this.moveDrag(event)
			return
		}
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
			return point ? { ...copy(drag.origin), [drag.anchor]: point } : undefined
		}
		const logical = this.logicalAt(x)
		const price = this.series?.coordinateToPrice(y)
		if (logical === undefined || price === null || price === undefined) return undefined
		const shift = Math.round(logical - drag.startLogical)
		const delta = price - drag.startPrice
		const moved: Anchors = {}
		for (const [name, [time, value]] of Object.entries(drag.origin)) {
			const origin = timeToLogical(this.axis, time / 1000)
			const target =
				origin === undefined ? undefined : logicalToTime(this.axis, origin + shift)
			moved[name] = [target === undefined ? time : target * 1000, value + delta]
		}
		return moved
	}

	private readonly onUp = (event: PointerEvent): void => {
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
		this.gesture = undefined
		this.events.draft(undefined)
	}

	private readonly onKey = (event: KeyboardEvent): void => {
		const target = event.target
		if (target instanceof Element && target.closest(EDITABLE)) return
		if (event.key === 'Escape') {
			if (this.tool) {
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
