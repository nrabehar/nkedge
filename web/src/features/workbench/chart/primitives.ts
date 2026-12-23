import type {
	AutoscaleInfo,
	IChartApiBase,
	IPrimitivePaneRenderer,
	ISeriesApi,
	ISeriesPrimitive,
	SeriesAttachedParameter,
	SeriesType,
} from 'lightweight-charts'

import type { BandSegment, ShadeRange } from '../engine/render-model'

import { asTime } from './time'

type Target = Parameters<IPrimitivePaneRenderer['draw']>[0]

type Attached = {
	chart: IChartApiBase
	series: ISeriesApi<SeriesType>
	requestUpdate: () => void
}

abstract class BasePrimitive<Data> implements ISeriesPrimitive {
	protected attachedTo: Attached | undefined
	protected data: Data

	constructor(initial: Data) {
		this.data = initial
	}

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

	setData(data: Data): void {
		this.data = data
		this.attachedTo?.requestUpdate()
	}

	updateAllViews(): void {}

	protected abstract draw(target: Target, attached: Attached): void

	paneViews() {
		return [
			{
				zOrder: () => 'bottom' as const,
				renderer: (): IPrimitivePaneRenderer => ({
					draw: (target) => {
						const attached = this.attachedTo
						if (attached) this.draw(target, attached)
					},
				}),
			},
		]
	}
}

const clear = (color: string): string => color.replace(/,\s*[\d.]+\)$/, ', 0)')

const fadeGradient = (
	context: CanvasRenderingContext2D,
	color: string,
	fade: 'down' | 'up',
	uppers: readonly (number | undefined)[],
	lowers: readonly (number | undefined)[],
	ratio: number,
): CanvasGradient => {
	const top = Math.min(...uppers.map((value) => value ?? 0)) * ratio
	const bottom = Math.max(...lowers.map((value) => value ?? 0)) * ratio
	const gradient = context.createLinearGradient(0, top, 0, bottom)
	gradient.addColorStop(0, fade === 'down' ? color : clear(color))
	gradient.addColorStop(1, fade === 'down' ? clear(color) : color)
	return gradient
}

export class BandPrimitive extends BasePrimitive<BandSegment[]> {
	autoscaleInfo(first: number, last: number): AutoscaleInfo | null {
		const timeScale = this.attachedTo?.chart.timeScale()
		let low = Number.POSITIVE_INFINITY
		let high = Number.NEGATIVE_INFINITY
		for (const segment of this.data) {
			const index = timeScale?.timeToIndex(asTime(segment.time), true)
			if (index !== null && index !== undefined && (index < first || index > last)) continue
			low = Math.min(low, segment.upper, segment.lower)
			high = Math.max(high, segment.upper, segment.lower)
		}
		if (low > high) return null
		return { priceRange: { minValue: low, maxValue: high } }
	}

	protected draw(target: Target, { chart, series }: Attached): void {
		const timeScale = chart.timeScale()
		const points = this.data.map((segment) => ({
			x: timeScale.timeToCoordinate(asTime(segment.time)),
			upper: series.priceToCoordinate(segment.upper),
			lower: series.priceToCoordinate(segment.lower),
			color: segment.color,
			fade: segment.fade,
		}))
		target.useBitmapCoordinateSpace(({ context, horizontalPixelRatio, verticalPixelRatio }) => {
			for (let index = 1; index < points.length; index += 1) {
				const from = points[index - 1]
				const to = points[index]
				if (!from || !to) continue
				const values = [from.x, from.upper, from.lower, to.x, to.upper, to.lower]
				if (values.some((value) => value === null)) continue
				const [x1, u1, l1, x2, u2, l2] = values as number[]
				context.beginPath()
				context.moveTo((x1 ?? 0) * horizontalPixelRatio, (u1 ?? 0) * verticalPixelRatio)
				context.lineTo((x2 ?? 0) * horizontalPixelRatio, (u2 ?? 0) * verticalPixelRatio)
				context.lineTo((x2 ?? 0) * horizontalPixelRatio, (l2 ?? 0) * verticalPixelRatio)
				context.lineTo((x1 ?? 0) * horizontalPixelRatio, (l1 ?? 0) * verticalPixelRatio)
				context.closePath()
				context.fillStyle =
					to.fade === 'none'
						? to.color
						: fadeGradient(
								context,
								to.color,
								to.fade,
								[u1, u2],
								[l1, l2],
								verticalPixelRatio,
							)
				context.fill()
			}
		})
	}
}

export class ShadePrimitive extends BasePrimitive<ShadeRange[]> {
	protected draw(target: Target, { chart }: Attached): void {
		const timeScale = chart.timeScale()
		const half = Math.max(1, timeScale.options().barSpacing / 2)
		const spans = this.data.map((range) => ({
			left: timeScale.timeToCoordinate(asTime(range.from)),
			right: timeScale.timeToCoordinate(asTime(range.to)),
			color: range.color,
		}))
		target.useBitmapCoordinateSpace(({ context, bitmapSize, horizontalPixelRatio }) => {
			for (const span of spans) {
				if (span.left === null || span.right === null) continue
				const left = (span.left - half) * horizontalPixelRatio
				const right = (span.right + half) * horizontalPixelRatio
				context.fillStyle = span.color
				context.fillRect(left, 0, right - left, bitmapSize.height)
			}
		})
	}
}
