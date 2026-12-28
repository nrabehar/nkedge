import type { ZoomBox } from './drawing-controller'

export type MeasureSpot = { x: number; y: number; index: number; price: number }

export type MeasureBox = { box: ZoomBox; from: MeasureSpot; to: MeasureSpot; done: boolean }

const SMALLEST = 4

export class MeasureGesture {
	private start: MeasureSpot | undefined
	private shown = false
	private listener: ((box: MeasureBox | undefined) => void) | undefined

	private readonly element: HTMLElement
	private readonly spotAt: (event: PointerEvent) => MeasureSpot | undefined

	constructor(element: HTMLElement, spotAt: (event: PointerEvent) => MeasureSpot | undefined) {
		this.element = element
		this.spotAt = spotAt
		element.addEventListener('pointerdown', this.onDown, true)
		element.addEventListener('pointermove', this.onMove)
		element.addEventListener('pointerup', this.onUp)
		element.addEventListener('pointercancel', this.clear)
		element.addEventListener('wheel', this.clear)
		window.addEventListener('keydown', this.onKey)
	}

	onBox(listener: (box: MeasureBox | undefined) => void): void {
		this.listener = listener
	}

	dispose(): void {
		this.element.removeEventListener('pointerdown', this.onDown, true)
		this.element.removeEventListener('pointermove', this.onMove)
		this.element.removeEventListener('pointerup', this.onUp)
		this.element.removeEventListener('pointercancel', this.clear)
		this.element.removeEventListener('wheel', this.clear)
		window.removeEventListener('keydown', this.onKey)
	}

	readonly clear = (): void => {
		this.start = undefined
		if (!this.shown) return
		this.shown = false
		this.listener?.(undefined)
	}

	private emit(from: MeasureSpot, to: MeasureSpot, done: boolean): void {
		this.shown = true
		this.listener?.({
			box: {
				left: Math.min(from.x, to.x),
				top: Math.min(from.y, to.y),
				width: Math.abs(to.x - from.x),
				height: Math.abs(to.y - from.y),
			},
			from,
			to,
			done,
		})
	}

	private readonly onDown = (event: PointerEvent): void => {
		if (event.button !== 0) return
		this.clear()
		if (!event.shiftKey) return
		const spot = this.spotAt(event)
		if (!spot) return
		event.preventDefault()
		event.stopImmediatePropagation()
		this.start = spot
		this.element.setPointerCapture(event.pointerId)
	}

	private readonly onMove = (event: PointerEvent): void => {
		const spot = this.start && this.spotAt(event)
		if (this.start && spot) this.emit(this.start, spot, false)
	}

	private readonly onUp = (event: PointerEvent): void => {
		const from = this.start
		if (!from) return
		this.start = undefined
		if (this.element.hasPointerCapture(event.pointerId))
			this.element.releasePointerCapture(event.pointerId)
		const to = this.spotAt(event)
		if (to && Math.hypot(to.x - from.x, to.y - from.y) >= SMALLEST) this.emit(from, to, true)
		else this.clear()
	}

	private readonly onKey = (event: KeyboardEvent): void => {
		if (event.key === 'Escape') this.clear()
	}
}
