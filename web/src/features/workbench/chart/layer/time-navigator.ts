import { PriceScaleMode } from 'lightweight-charts'
import type { IChartApi } from 'lightweight-charts'

import type { Bar } from '../../engine/bar'
import type { ChartSettings } from '../../state/chart-settings'
import type { ScaleMode, ScaleOptions } from '../layer-types'
import type { MainSeries } from '../main-series'
import { asTime } from '../time'
import { latestInView, zoomedRange } from '../view-range'
import type { LogicalRange } from '../view-range'

import { centeredRange, cursorIndex, revealedRange, scrollShift } from './navigation'
import type { CursorTarget } from './navigation'
import { mostlyOutside } from './visible-bars'

const OLDER_THRESHOLD = 100

const SCALE_MODES: Readonly<Record<ScaleMode, PriceScaleMode>> = {
	normal: PriceScaleMode.Normal,
	log: PriceScaleMode.Logarithmic,
	percent: PriceScaleMode.Percentage,
	indexed: PriceScaleMode.IndexedTo100,
}

type NavigatorScene = {
	bars: readonly Bar[]
	rightBars: number
	canvas: ChartSettings['canvas']
}

export class TimeNavigator {
	private pendingStart: number | undefined
	private autoScale = true
	private latestVisible: boolean | undefined
	private latestListener: ((visible: boolean) => void) | undefined
	private scaleLostListener: (() => void) | undefined
	private olderListener: (() => void) | undefined

	private readonly chart: IChartApi
	private readonly scene: () => NavigatorScene

	constructor(chart: IChartApi, scene: () => NavigatorScene) {
		this.chart = chart
		this.scene = scene
	}

	get followingLatest(): boolean | undefined {
		return this.latestVisible
	}

	onNeedOlder(listener: () => void): void {
		this.olderListener = listener
	}

	onLatestVisible(listener: (visible: boolean) => void): void {
		this.latestListener = listener
		if (this.latestVisible !== undefined) listener(this.latestVisible)
	}

	onScaleLost(listener: () => void): void {
		this.scaleLostListener = listener
	}

	setScaleMode(mode: ScaleMode): void {
		this.chart.priceScale('right').applyOptions({ mode: SCALE_MODES[mode] })
	}

	setScaleOptions(options: ScaleOptions): void {
		this.autoScale = options.auto
		this.chart
			.priceScale('right')
			.applyOptions({ autoScale: options.auto, invertScale: options.invert })
	}

	private restoreAutoScale(): void {
		this.chart.priceScale('right').applyOptions({ autoScale: this.autoScale })
	}

	checkScaleVisible(range: LogicalRange | null): void {
		const { bars } = this.scene()
		if (this.autoScale || !range || bars.length === 0) return
		const prices = this.chart.priceScale('right').getVisibleRange()
		if (!prices) return
		if (mostlyOutside(bars, range, prices)) this.scaleLostListener?.()
	}

	checkLatest(range: LogicalRange | null): void {
		const { bars } = this.scene()
		if (!range || bars.length === 0) return
		const visible = latestInView(range, bars.length)
		if (visible === this.latestVisible) return
		this.latestVisible = visible
		this.latestListener?.(visible)
	}

	checkOlder(range: LogicalRange | null): void {
		if (!range || !this.scene().bars[0] || range.from > OLDER_THRESHOLD) return
		this.olderListener?.()
	}

	followBars(
		previous: readonly Bar[],
		range: LogicalRange | null,
		restoreView: () => boolean,
	): void {
		const { bars, rightBars } = this.scene()
		const first = bars[0]
		const rewound = (bars.at(-1)?.time ?? 0) < (previous.at(-1)?.time ?? 0)
		const prepended =
			previous[0] && first ? bars.findIndex((bar) => bar.time === previous[0]?.time) : 0
		if (this.pendingStart !== undefined && prepended > 0) {
			this.applyPendingRange()
		} else if (range && prepended > 0) {
			this.chart
				.timeScale()
				.setVisibleLogicalRange({ from: range.from + prepended, to: range.to + prepended })
		} else if (previous.length === 0 && restoreView()) {
			this.restoreAutoScale()
		} else if (previous.length === 0 || rewound) {
			this.chart.timeScale().scrollToPosition(rightBars, false)
			this.restoreAutoScale()
		}
	}

	keepLatest(following: boolean | undefined): void {
		const { bars, rightBars } = this.scene()
		const range = this.chart.timeScale().getVisibleLogicalRange()
		if (!following || !range || latestInView(range, bars.length)) return
		this.chart.timeScale().scrollToPosition(rightBars, false)
	}

	scrollToTime(time: number): void {
		const index = this.scene().bars.findIndex((bar) => bar.time >= time)
		if (index < 0) return
		const range = this.chart.timeScale().getVisibleLogicalRange()
		this.chart.timeScale().setVisibleLogicalRange(centeredRange(index, range))
	}

	goToDate(time: number): void {
		const first = this.scene().bars[0]
		if (first && first.time <= time) this.scrollToTime(time)
		else this.showRange(time)
	}

	showRange(start: number | undefined): void {
		if (start === undefined) {
			this.pendingStart = undefined
			this.chart.timeScale().fitContent()
			return
		}
		this.pendingStart = start
		this.applyPendingRange()
	}

	private applyPendingRange(): void {
		const start = this.pendingStart
		const { bars, rightBars } = this.scene()
		const first = bars[0]
		if (start === undefined || !first) return
		const index = Math.max(
			0,
			bars.findIndex((bar) => bar.time >= start),
		)
		this.chart.timeScale().setVisibleLogicalRange({
			from: index - 0.5,
			to: bars.length - 1 + rightBars,
		})
		if (first.time > start) this.olderListener?.()
		else this.pendingStart = undefined
	}

	fitContent(): void {
		const { bars, rightBars } = this.scene()
		this.restoreAutoScale()
		this.chart.timeScale().setVisibleLogicalRange({
			from: -0.5,
			to: Math.max(bars.length - 1, 0) + rightBars,
		})
	}

	scrollToLatest(): void {
		this.restoreAutoScale()
		this.chart.timeScale().scrollToPosition(this.scene().rightBars, true)
	}

	zoom(direction: 1 | -1): void {
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		if (range)
			timeScale.setVisibleLogicalRange(
				zoomedRange(range, direction, this.scene().canvas.zoomStep),
			)
	}

	scrollBars(direction: 1 | -1): void {
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		if (!range) return
		const shift = scrollShift(range, this.scene().canvas.scrollShare)
		timeScale.scrollToPosition(timeScale.scrollPosition() + direction * shift, true)
	}

	moveCursor(
		target: CursorTarget,
		main: MainSeries | undefined,
		hoverTime: number | undefined,
	): void {
		const { bars } = this.scene()
		if (!main || bars.length === 0) return
		const index = cursorIndex(bars, hoverTime, target)
		const bar = bars[index]
		if (!bar) return
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		const revealed = range ? revealedRange(range, index) : undefined
		if (revealed) timeScale.setVisibleLogicalRange(revealed)
		this.chart.setCrosshairPosition(bar.close, asTime(bar.time), main)
	}
}
