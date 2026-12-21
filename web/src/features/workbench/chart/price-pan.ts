import { PriceScaleMode } from 'lightweight-charts'
import type { IChartApi } from 'lightweight-charts'

type Range = { from: number; to: number }
type Start = { y: number; range: Range; height: number; moved: boolean }

const THRESHOLD = 3

export const shiftedRange = (
	range: Range,
	pixels: number,
	height: number,
	mode: PriceScaleMode,
	inverted: boolean,
): Range | undefined => {
	if (height <= 0) return undefined
	const sign = inverted ? -1 : 1
	if (mode === PriceScaleMode.Normal) {
		const shift = ((range.to - range.from) / height) * pixels * sign
		return { from: range.from + shift, to: range.to + shift }
	}
	if (mode === PriceScaleMode.Logarithmic && range.from > 0 && range.to > 0) {
		const factor = Math.exp((Math.log(range.to / range.from) / height) * pixels * sign)
		return { from: range.from * factor, to: range.to * factor }
	}
	return undefined
}

export class PricePan {
	private readonly chart: IChartApi
	private readonly onStart: () => void
	private start: Start | undefined

	constructor(chart: IChartApi, onStart: () => void) {
		this.chart = chart
		this.onStart = onStart
	}

	begin(y: number): void {
		const range = this.chart.priceScale('right').getVisibleRange()
		if (!range) return
		this.end()
		this.start = { y, range, height: this.chart.paneSize(0).height, moved: false }
		window.addEventListener('pointermove', this.move)
		window.addEventListener('pointerup', this.end)
		window.addEventListener('pointercancel', this.end)
	}

	dispose(): void {
		this.end()
	}

	private readonly move = (event: PointerEvent): void => {
		const start = this.start
		if (!start) return
		if ((event.buttons & 1) === 0) {
			this.end()
			return
		}
		const top = this.chart.chartElement().getBoundingClientRect().top
		const pixels = event.clientY - top - start.y
		if (!start.moved && Math.abs(pixels) < THRESHOLD) return
		const scale = this.chart.priceScale('right')
		const { mode, invertScale } = scale.options()
		const next = shiftedRange(start.range, pixels, start.height, mode, invertScale)
		if (!next || !Number.isFinite(next.from) || !Number.isFinite(next.to)) return
		if (!start.moved) {
			start.moved = true
			this.onStart()
		}
		scale.setVisibleRange(next)
	}

	private readonly end = (): void => {
		this.start = undefined
		window.removeEventListener('pointermove', this.move)
		window.removeEventListener('pointerup', this.end)
		window.removeEventListener('pointercancel', this.end)
	}
}
