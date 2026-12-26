import type { IChartApi, Logical, MouseEventParams } from 'lightweight-charts'

import type { Bar } from '../../engine/bar'
import type { CrosshairSnapshot, CursorPoint, PriceHover } from '../layer-types'
import type { MainSeries } from '../main-series'
import { asTime, realTime } from '../time'

import { barAt, barAtOrBefore } from './bar-search'

type CrosshairScene = {
	bars: readonly Bar[]
	main: MainSeries | undefined
	indicators: (time: number | undefined) => CrosshairSnapshot['indicators']
}

export class CrosshairTracker {
	private hoverTime: number | undefined
	private syncing = false
	private snapshotListener: ((snapshot: CrosshairSnapshot) => void) | undefined
	private hoverListener: ((time: number | undefined) => void) | undefined
	private pointerListener: ((point: CursorPoint | undefined) => void) | undefined
	private priceHoverListener: ((hover: PriceHover | undefined) => void) | undefined

	private readonly chart: IChartApi
	private readonly scene: () => CrosshairScene

	constructor(chart: IChartApi, scene: () => CrosshairScene) {
		this.chart = chart
		this.scene = scene
		chart.subscribeCrosshairMove((parameter) => this.handle(parameter))
	}

	get time(): number | undefined {
		return this.hoverTime
	}

	onSnapshot(listener: (snapshot: CrosshairSnapshot) => void): void {
		this.snapshotListener = listener
		this.emit()
	}

	onHover(listener: (time: number | undefined) => void): void {
		this.hoverListener = listener
	}

	onPointer(listener: (point: CursorPoint | undefined) => void): void {
		this.pointerListener = listener
	}

	onPriceHover(listener: (hover: PriceHover | undefined) => void): void {
		this.priceHoverListener = listener
	}

	syncTo(time: number | undefined): void {
		const { bars, main } = this.scene()
		if (!main) return
		const target = time === undefined ? undefined : barAtOrBefore(bars, time)
		this.syncing = true
		try {
			if (target) this.chart.setCrosshairPosition(target.close, asTime(target.time), main)
			else this.chart.clearCrosshairPosition()
		} finally {
			this.syncing = false
		}
	}

	emit(): void {
		const listener = this.snapshotListener
		if (!listener) return
		const { bars, indicators } = this.scene()
		const time = this.hoverTime
		const bar = time === undefined ? bars.at(-1) : barAt(bars, time)
		listener({ time, bar, indicators: indicators(time) })
	}

	private handle(parameter: MouseEventParams): void {
		this.emitPointer(parameter)
		this.emitPriceHover(parameter)
		const time = typeof parameter.time === 'number' ? realTime(parameter.time) : undefined
		if (time === this.hoverTime) return
		this.hoverTime = time
		if (!this.syncing) this.hoverListener?.(this.hoverTime)
		this.emit()
	}

	private emitPriceHover(parameter: MouseEventParams): void {
		const y = parameter.point?.y
		const price = y === undefined ? null : this.scene().main?.coordinateToPrice(y)
		this.priceHoverListener?.(
			y === undefined || price === null || price === undefined
				? undefined
				: { y, price, axisWidth: this.chart.priceScale('right').width() },
		)
	}

	private emitPointer(parameter: MouseEventParams): void {
		const { bars, main } = this.scene()
		const point = parameter.point
		const logical = parameter.logical
		if (!point || logical === undefined || bars.length === 0) {
			this.pointerListener?.(undefined)
			return
		}
		const index = Math.round(logical)
		const bar = bars[index]
		const x = this.chart.timeScale().logicalToCoordinate(index as Logical)
		const top = bar ? main?.priceToCoordinate(bar.high) : undefined
		const bottom = bar ? main?.priceToCoordinate(bar.low) : undefined
		this.pointerListener?.({
			x: x ?? point.x,
			y: point.y,
			pane: parameter.paneIndex ?? 0,
			top: top ?? undefined,
			bottom: bottom ?? undefined,
		})
	}
}
