import type { IChartApi } from 'lightweight-charts'

import type { Gutter } from '../layer-types'

const sameTops = (left: readonly number[], right: readonly number[]): boolean =>
	left.length === right.length && left.every((top, index) => top === right[index])

export class PaneLayout {
	private readonly observer: ResizeObserver
	private tops: number[] = []
	private gutter: Gutter = { right: 0, bottom: 0 }
	private layoutListener: ((tops: number[]) => void) | undefined
	private gutterListener: ((gutter: Gutter) => void) | undefined

	private readonly chart: IChartApi

	constructor(chart: IChartApi) {
		this.chart = chart
		this.observer = new ResizeObserver(() => this.measure())
		chart.timeScale().subscribeSizeChange(() => this.measureGutter())
	}

	onLayout(listener: (tops: number[]) => void): void {
		this.layoutListener = listener
		this.measure()
	}

	onGutter(listener: (gutter: Gutter) => void): void {
		this.gutterListener = listener
		this.measureGutter()
	}

	stretch(): void {
		this.chart.panes().forEach((pane, index) => {
			pane.setStretchFactor(index === 0 ? 3 : 1)
		})
	}

	observe(): void {
		this.observer.disconnect()
		this.observer.observe(this.chart.chartElement())
		for (const pane of this.chart.panes()) {
			const element = pane.getHTMLElement()
			if (element) this.observer.observe(element)
		}
	}

	measureSoon(): void {
		requestAnimationFrame(() => this.measure())
	}

	dispose(): void {
		this.observer.disconnect()
	}

	private measure(): void {
		const origin = this.chart.chartElement().getBoundingClientRect().top
		const tops = this.chart
			.panes()
			.map((pane) =>
				Math.round((pane.getHTMLElement()?.getBoundingClientRect().top ?? origin) - origin),
			)
		if (sameTops(tops, this.tops)) return
		this.tops = tops
		this.layoutListener?.(tops)
	}

	private measureGutter(): void {
		const right = Math.round(this.chart.priceScale('right').width())
		const bottom = Math.round(this.chart.timeScale().height())
		if (right === this.gutter.right && bottom === this.gutter.bottom) return
		this.gutter = { right, bottom }
		this.gutterListener?.(this.gutter)
	}
}
