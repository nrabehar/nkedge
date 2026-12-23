import type {
	IChartApiBase,
	IPrimitivePaneRenderer,
	IPrimitivePaneView,
	ISeriesApi,
	ISeriesPrimitive,
	Logical,
	SeriesAttachedParameter,
	SeriesType,
} from 'lightweight-charts'

import { CHART_FONT } from '@/shared/charts'

import { bandAt, INNER_SIGMA, OUTER_SIGMA } from '../engine/horizon'

import { besideOffset } from './live-pulse-primitive'

export type HorizonState = {
	origin: number
	sigma: number
	index: number
	color: string
	onBar: boolean
}

type Point = { x: number; upper: number; lower: number }
type Shape = { inner: Point[]; outer: Point[]; color: string; labels: Label[] }
type Label = { x: number; y: number; text: string }

const INNER_FILL = 0.13
const OUTER_FILL = 0.06
const EDGE_ALPHA = 0.45
const LABEL_ALPHA = 0.7
const LABEL_FONT = `10px ${CHART_FONT}`
const LABEL_GAP = 4
const SAMPLE_PX = 2
const LABEL_MARGIN = 8

const area = (context: CanvasRenderingContext2D, points: readonly Point[]): void => {
	context.beginPath()
	points.forEach((point, index) => {
		if (index === 0) context.moveTo(point.x, point.upper)
		else context.lineTo(point.x, point.upper)
	})
	for (let index = points.length - 1; index >= 0; index -= 1) {
		const point = points[index]
		if (point) context.lineTo(point.x, point.lower)
	}
	context.closePath()
}

const edge = (
	context: CanvasRenderingContext2D,
	points: readonly Point[],
	side: 'upper' | 'lower',
): void => {
	context.beginPath()
	points.forEach((point, index) => {
		if (index === 0) context.moveTo(point.x, point[side])
		else context.lineTo(point.x, point[side])
	})
	context.stroke()
}

class HorizonRenderer implements IPrimitivePaneRenderer {
	private readonly shape: Shape | undefined

	constructor(shape: Shape | undefined) {
		this.shape = shape
	}

	draw(): void {}

	drawBackground(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
		const shape = this.shape
		if (!shape || shape.outer.length < 2) return
		target.useMediaCoordinateSpace(({ context }) => {
			const first = shape.outer[0]
			const last = shape.outer.at(-1)
			if (!first || !last) return
			context.save()
			const fade = context.createLinearGradient(first.x, 0, last.x, 0)
			fade.addColorStop(0, shape.color)
			fade.addColorStop(1, 'transparent')
			context.fillStyle = fade
			context.globalAlpha = OUTER_FILL
			area(context, shape.outer)
			context.fill()
			context.globalAlpha = INNER_FILL
			area(context, shape.inner)
			context.fill()
			context.strokeStyle = shape.color
			context.lineWidth = 1
			context.globalAlpha = EDGE_ALPHA
			context.setLineDash([2, 3])
			edge(context, shape.outer, 'upper')
			edge(context, shape.outer, 'lower')
			context.setLineDash([])
			edge(context, shape.inner, 'upper')
			edge(context, shape.inner, 'lower')
			context.globalAlpha = LABEL_ALPHA
			context.fillStyle = shape.color
			context.font = LABEL_FONT
			context.textBaseline = 'middle'
			context.textAlign = 'right'
			for (const label of shape.labels) context.fillText(label.text, label.x, label.y)
			context.restore()
		})
	}
}

export class HorizonPrimitive implements ISeriesPrimitive {
	private chart: IChartApiBase | undefined
	private series: ISeriesApi<SeriesType> | undefined
	private request: (() => void) | undefined
	private state: HorizonState | undefined
	private shape: Shape | undefined

	private readonly view: IPrimitivePaneView = {
		zOrder: () => 'bottom',
		renderer: () => new HorizonRenderer(this.shape),
	}

	attached(parameter: SeriesAttachedParameter): void {
		this.chart = parameter.chart
		this.series = parameter.series
		this.request = parameter.requestUpdate
	}

	detached(): void {
		this.chart = undefined
		this.series = undefined
		this.request = undefined
	}

	set(state: HorizonState | undefined): void {
		this.state = state
		this.request?.()
	}

	updateAllViews(): void {
		this.shape = this.project()
	}

	private project(): Shape | undefined {
		const state = this.state
		const chart = this.chart
		const series = this.series
		if (!state || !chart || !series) return undefined
		const timeScale = chart.timeScale()
		const width = timeScale.width()
		const start = timeScale.logicalToCoordinate(state.index as Logical)
		const spacing = timeScale.options().barSpacing
		if (start === null || start >= width || !(spacing > 0)) return undefined
		const inner: Point[] = []
		const outer: Point[] = []
		const coordinate = (price: number) => series.priceToCoordinate(price)
		const from = state.onBar ? start : start + besideOffset(spacing)
		for (let x = Math.max(from, 0); x <= width; x += SAMPLE_PX) {
			const ahead = (x - start) / spacing
			const near = bandAt(state.origin, state.sigma, INNER_SIGMA, ahead)
			const far = bandAt(state.origin, state.sigma, OUTER_SIGMA, ahead)
			const innerUpper = coordinate(near.upper)
			const innerLower = coordinate(near.lower)
			const outerUpper = coordinate(far.upper)
			const outerLower = coordinate(far.lower)
			if (
				innerUpper === null ||
				innerLower === null ||
				outerUpper === null ||
				outerLower === null
			)
				return undefined
			inner.push({ x, upper: innerUpper, lower: innerLower })
			outer.push({ x, upper: outerUpper, lower: outerLower })
		}
		if (outer.length < 2) return undefined
		const height = chart.paneSize().height - LABEL_MARGIN
		const tipInner = inner.at(-1)
		const tipOuter = outer.at(-1)
		const labels: Label[] = []
		const place = (tip: Point | undefined, text: string) => {
			if (!tip || tip.upper < LABEL_MARGIN || tip.upper > height) return
			labels.push({ x: tip.x - LABEL_GAP, y: tip.upper - LABEL_GAP * 2, text })
		}
		place(tipOuter, `${String(OUTER_SIGMA)}σ`)
		place(tipInner, `${String(INNER_SIGMA)}σ`)
		return { inner, outer, color: state.color, labels }
	}

	paneViews(): readonly IPrimitivePaneView[] {
		return [this.view]
	}
}
