import {
	CrosshairMode,
	HistogramSeries,
	LineSeries,
	LineStyle,
	PriceScaleMode,
} from 'lightweight-charts'
import type { IChartApi, IPriceLine, ISeriesApi, MouseEventParams } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'
import type { Bar } from '../engine/bar'

import type { TimeAxis } from '../drawings/time-axis'

import { DrawingController } from './drawing-controller'
import type { Anchors, ControllerEvents, ToolSpec, ZoomBox } from './drawing-controller'
import type { SavedView } from '../state/viewport-store'
import { DrawingsPrimitive } from './drawing-primitive'
import type { ChartObject } from './drawing-primitive'
import { IndicatorGroup, signatureOf } from './indicator-group'
import type { IndicatorInput } from './indicator-group'
import type {
	ChartType,
	CompareInput,
	CrosshairSnapshot,
	CursorMode,
	PriceMarker,
	ScaleMode,
	ScaleOptions,
} from './layer-types'
import { applyMainColors, createMainSeries, FILL_ALPHA, mainSeriesData } from './main-series'
import type { MainSeries } from './main-series'
import { asTime } from './time'
import { toLogicalRange, toSavedView } from './view-range'
import type { LogicalRange } from './view-range'

const CURSOR_STYLES: Readonly<Record<CursorMode, string>> = {
	cross: 'crosshair',
	dot: 'crosshair',
	arrow: 'default',
	eraser: 'cell',
}

const RIGHT_MARGIN = 10
const VIEW_SAVE_MS = 300
const MARKER_COLOR = '#f59e0b'

export class WorkbenchLayer {
	private readonly chart: IChartApi
	private main: MainSeries | undefined
	private volume: ISeriesApi<'Histogram'> | undefined
	private bars: Bar[] = []
	private compareInputs: CompareInput[] = []
	private compareSeries = new Map<string, ISeriesApi<'Line'>>()
	private type: ChartType = 'candles'
	private showVolume = true
	private autoScale = true
	private colors: ChartColors | undefined
	private groups = new Map<string, IndicatorGroup>()
	private inputs: IndicatorInput[] = []
	private crosshairListener: ((snapshot: CrosshairSnapshot) => void) | undefined
	private olderListener: (() => void) | undefined
	private pendingStart: number | undefined
	private viewKey: string | undefined
	private pendingView: SavedView | undefined
	private viewTimer: number | undefined
	private viewListener: ((key: string, view: SavedView) => void) | undefined
	private lastRequestedFor: number | undefined
	private hoverTime: number | undefined
	private hoverListener: ((time: number | undefined) => void) | undefined
	private syncing = false
	private precision: number | undefined
	private axis: TimeAxis = { times: [], step: 60 }
	private readonly drawings = new DrawingsPrimitive()
	private readonly controller: DrawingController
	private readonly observer: ResizeObserver
	private layoutListener: ((tops: number[]) => void) | undefined
	private tops: number[] = []
	private markers: PriceMarker[] = []
	private markerLines: IPriceLine[] = []
	private clickListener: ((time: number | undefined) => void) | undefined

	constructor(chart: IChartApi) {
		this.chart = chart
		this.controller = new DrawingController(chart)
		this.observer = new ResizeObserver(() => this.measure())
		chart.applyOptions({ timeScale: { rightOffset: RIGHT_MARGIN } })
		chart.subscribeCrosshairMove((parameter) => this.handleCrosshair(parameter))
		chart.subscribeClick((parameter) => {
			const time = parameter.time
			this.clickListener?.(typeof time === 'number' ? time : undefined)
		})
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => this.captureView(range))
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
			const first = this.bars[0]
			if (!range || !first || range.from > 40 || this.lastRequestedFor === first.time) return
			this.lastRequestedFor = first.time
			this.olderListener?.()
		})
	}

	applyColors(colors: ChartColors): void {
		this.colors = colors
		this.chart.applyOptions({
			layout: {
				panes: {
					enableResize: true,
					separatorColor: colors.grid,
					separatorHoverColor: colors.text,
				},
			},
		})
		this.restyleMain()
		this.applyVolume()
	}

	onCrosshair(listener: (snapshot: CrosshairSnapshot) => void): void {
		this.crosshairListener = listener
		this.emit()
	}

	onHover(listener: (time: number | undefined) => void): void {
		this.hoverListener = listener
	}

	setSyncCrosshair(time: number | undefined): void {
		const main = this.main
		if (!main) return
		const target = time === undefined ? undefined : this.nearestBar(time)
		this.syncing = true
		try {
			if (target) this.chart.setCrosshairPosition(target.close, asTime(target.time), main)
			else this.chart.clearCrosshairPosition()
		} finally {
			this.syncing = false
		}
	}

	private nearestBar(time: number): Bar | undefined {
		let found: Bar | undefined
		for (let low = 0, high = this.bars.length - 1; low <= high;) {
			const middle = (low + high) >> 1
			const bar = this.bars[middle]
			if (!bar) break
			if (bar.time <= time) {
				found = bar
				low = middle + 1
			} else {
				high = middle - 1
			}
		}
		return found
	}

	onNeedOlder(listener: () => void): void {
		this.olderListener = listener
	}

	setChartType(type: ChartType): void {
		if (type === this.type && this.main) return
		this.type = type
		this.rebuildMain()
	}

	setCompare(lines: readonly CompareInput[]): void {
		this.compareInputs = [...lines]
		this.syncCompare()
	}

	private syncCompare(): void {
		if (!this.main) return
		const wanted = new Set(this.compareInputs.map((line) => line.id))
		for (const [id, series] of this.compareSeries) {
			if (wanted.has(id)) continue
			this.chart.removeSeries(series)
			this.compareSeries.delete(id)
		}
		for (const line of this.compareInputs) {
			const existing = this.compareSeries.get(line.id)
			const series =
				existing ??
				this.chart.addSeries(LineSeries, {
					lineWidth: 2,
					priceLineVisible: false,
					crosshairMarkerVisible: false,
				})
			series.applyOptions({ color: line.color, title: line.symbol })
			series.setData(
				line.points.map((point) => ({ time: asTime(point.time), value: point.value })),
			)
			this.compareSeries.set(line.id, series)
		}
	}

	setPriceMarkers(markers: readonly PriceMarker[]): void {
		this.markers = [...markers]
		this.applyMarkers()
	}

	setPrecision(digits: number): void {
		if (digits === this.precision) return
		this.precision = digits
		this.applyPrecision()
	}

	setVolume(visible: boolean): void {
		this.showVolume = visible
		this.applyVolume()
	}

	setBars(bars: Bar[]): void {
		const previous = this.bars
		this.bars = bars
		this.controller.setBars(bars)
		const first = bars[0]
		if (first && previous[0] && first.time !== previous[0].time) {
			this.lastRequestedFor = undefined
		}
		const rewound = (bars.at(-1)?.time ?? 0) < (previous.at(-1)?.time ?? 0)
		const range = this.chart.timeScale().getVisibleLogicalRange()
		const prepended =
			previous[0] && first ? bars.findIndex((bar) => bar.time === previous[0]?.time) : 0
		if (!this.main) this.rebuildMain()
		else this.pushData()
		if (this.pendingStart !== undefined && prepended > 0) {
			this.applyPendingRange()
		} else if (range && prepended > 0) {
			this.chart
				.timeScale()
				.setVisibleLogicalRange({ from: range.from + prepended, to: range.to + prepended })
		} else if (previous.length === 0 && this.restoreView()) {
			this.restoreAutoScale()
		} else if (previous.length === 0 || rewound) {
			this.chart.timeScale().scrollToPosition(RIGHT_MARGIN, false)
			this.restoreAutoScale()
		}
		this.emit()
	}

	setViewport(key: string | undefined, saved: SavedView | undefined): void {
		window.clearTimeout(this.viewTimer)
		this.viewKey = key
		this.pendingView = saved
		if (this.bars.length > 0) this.restoreView()
	}

	onViewport(listener: (key: string, view: SavedView) => void): void {
		this.viewListener = listener
	}

	private restoreView(): boolean {
		const saved = this.pendingView
		this.pendingView = undefined
		if (!saved) return false
		const range = toLogicalRange(
			saved,
			this.bars.map((bar) => bar.time),
		)
		if (!range) return false
		this.chart.timeScale().setVisibleLogicalRange(range)
		return true
	}

	private captureView(range: LogicalRange | null): void {
		const key = this.viewKey
		if (!key || !range || this.pendingView || this.bars.length === 0) return
		const view = toSavedView(
			range,
			this.bars.map((bar) => bar.time),
		)
		if (!view) return
		window.clearTimeout(this.viewTimer)
		this.viewTimer = window.setTimeout(() => this.viewListener?.(key, view), VIEW_SAVE_MS)
	}

	setAxis(axis: TimeAxis): void {
		this.axis = axis
		this.drawings.setAxis(axis)
		this.controller.setAxis(axis)
		for (const group of this.groups.values()) group.setAxis(axis)
	}

	onLayout(listener: (tops: number[]) => void): void {
		this.layoutListener = listener
		this.measure()
	}

	private measure(): void {
		const origin = this.chart.chartElement().getBoundingClientRect().top
		const tops = this.chart
			.panes()
			.map((pane) =>
				Math.round((pane.getHTMLElement()?.getBoundingClientRect().top ?? origin) - origin),
			)
		const same =
			tops.length === this.tops.length && tops.every((top, index) => top === this.tops[index])
		if (same) return
		this.tops = tops
		this.layoutListener?.(tops)
	}

	private observePanes(): void {
		this.observer.disconnect()
		this.observer.observe(this.chart.chartElement())
		for (const pane of this.chart.panes()) {
			const element = pane.getHTMLElement()
			if (element) this.observer.observe(element)
		}
		requestAnimationFrame(() => this.measure())
	}

	setObjects(
		objects: readonly ChartObject[],
		tracked: ReadonlyMap<string, { anchors: Anchors; locked: boolean }>,
	): void {
		this.drawings.setObjects(objects)
		this.controller.setTracked(tracked)
	}

	setTool(tool: ToolSpec | undefined): void {
		this.controller.setTool(tool)
	}

	setMagnet(enabled: boolean): void {
		this.controller.setMagnet(enabled)
	}

	setStay(enabled: boolean): void {
		this.controller.setStay(enabled)
	}

	setZoom(enabled: boolean): void {
		this.controller.setZoom(enabled)
	}

	onZoomBox(listener: (box: ZoomBox | undefined) => void): void {
		this.controller.onZoomBox(listener)
	}

	setCursor(mode: CursorMode): void {
		this.controller.setEraser(mode === 'eraser')
		const lines = mode === 'cross'
		const hidden = mode === 'arrow' || mode === 'eraser'
		this.chart.applyOptions({
			crosshair: {
				mode: hidden ? CrosshairMode.Hidden : CrosshairMode.Normal,
				vertLine: { visible: lines },
				horzLine: { visible: lines },
			},
		})
		this.chart.chartElement().style.cursor = CURSOR_STYLES[mode]
	}

	setSelected(id: string | undefined): void {
		this.controller.setSelected(id)
	}

	onDrawing(events: ControllerEvents): void {
		this.controller.on(events)
	}

	setIndicators(inputs: IndicatorInput[]): void {
		this.inputs = inputs
		this.syncIndicators()
		this.emit()
	}

	onClick(listener: (time: number | undefined) => void): void {
		this.clickListener = listener
	}

	setScaleMode(mode: ScaleMode): void {
		const modes = {
			normal: PriceScaleMode.Normal,
			log: PriceScaleMode.Logarithmic,
			percent: PriceScaleMode.Percentage,
			indexed: PriceScaleMode.IndexedTo100,
		}
		this.chart.priceScale('right').applyOptions({ mode: modes[mode] })
	}

	setScaleOptions(options: ScaleOptions): void {
		this.autoScale = options.auto
		this.chart
			.priceScale('right')
			.applyOptions({ autoScale: options.auto, invertScale: options.invert })
	}

	scrollToTime(time: number): void {
		const index = this.bars.findIndex((bar) => bar.time >= time)
		if (index < 0) return
		const range = this.chart.timeScale().getVisibleLogicalRange()
		const half = range ? (range.to - range.from) / 2 : 60
		this.chart.timeScale().setVisibleLogicalRange({ from: index - half, to: index + half })
	}

	goToDate(time: number): void {
		const first = this.bars[0]
		if (first && first.time <= time) this.scrollToTime(time)
		else this.showRange(time)
	}

	screenshot(): HTMLCanvasElement {
		return this.chart.takeScreenshot()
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
		const first = this.bars[0]
		if (start === undefined || !first) return
		const index = Math.max(
			0,
			this.bars.findIndex((bar) => bar.time >= start),
		)
		this.chart
			.timeScale()
			.setVisibleLogicalRange({ from: index - 0.5, to: this.bars.length - 1 + RIGHT_MARGIN })
		if (first.time > start) {
			this.lastRequestedFor = undefined
			this.olderListener?.()
		} else {
			this.pendingStart = undefined
		}
	}

	private restoreAutoScale(): void {
		this.chart.priceScale('right').applyOptions({ autoScale: this.autoScale })
	}

	fitContent(): void {
		this.restoreAutoScale()
		this.chart.timeScale().setVisibleLogicalRange({
			from: -0.5,
			to: Math.max(this.bars.length - 1, 0) + RIGHT_MARGIN,
		})
	}

	scrollToLatest(): void {
		this.restoreAutoScale()
		this.chart.timeScale().scrollToPosition(RIGHT_MARGIN, true)
	}

	private rebuildMain(): void {
		for (const group of this.groups.values()) group.dispose()
		this.groups.clear()
		if (this.main) this.chart.removeSeries(this.main)
		this.main = createMainSeries(this.chart, this.type)
		this.main.attachPrimitive(this.drawings)
		this.controller.attach(this.main, this.drawings)
		this.applyPrecision()
		this.restyleMain()
		this.ensureVolume()
		this.pushData()
		this.syncIndicators()
		this.markerLines = []
		this.applyMarkers()
		this.syncCompare()
	}

	private applyMarkers(): void {
		const main = this.main
		if (!main) return
		for (const line of this.markerLines) main.removePriceLine(line)
		this.markerLines = this.markers.map((marker) =>
			main.createPriceLine({
				price: marker.price,
				title: marker.title,
				color: MARKER_COLOR,
				lineWidth: 1,
				lineStyle: LineStyle.Dashed,
				axisLabelVisible: true,
			}),
		)
	}

	private restyleMain(): void {
		if (this.colors && this.main) applyMainColors(this.main, this.type, this.colors, this.bars)
	}

	private pushData(): void {
		this.main?.setData(mainSeriesData(this.type, this.bars, this.colors))
		this.applyVolume()
		this.syncIndicators()
	}

	private applyPrecision(): void {
		const digits = this.precision
		if (digits === undefined) return
		this.main?.applyOptions({
			priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits },
		})
	}

	private ensureVolume(): void {
		if (this.volume) return
		this.volume = this.chart.addSeries(HistogramSeries, {
			priceFormat: { type: 'volume' },
			priceScaleId: 'volume',
			lastValueVisible: false,
			priceLineVisible: false,
		})
		this.chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } })
	}

	private applyVolume(): void {
		const volume = this.volume
		if (!volume) return
		volume.applyOptions({ visible: this.showVolume })
		if (!this.showVolume) return
		const up = `${this.colors?.bodyUp ?? '#26a69a'}${FILL_ALPHA}`
		const down = `${this.colors?.bodyDown ?? '#ef5350'}${FILL_ALPHA}`
		volume.setData(
			this.bars.map((bar) => ({
				time: asTime(bar.time),
				value: bar.volume,
				color: bar.close >= bar.open ? up : down,
			})),
		)
	}

	private syncIndicators(): void {
		const main = this.main
		if (!main) return
		const wanted = new Set(this.inputs.map((input) => input.instanceId))
		for (const [id, group] of this.groups) {
			if (!wanted.has(id)) {
				group.dispose()
				this.groups.delete(id)
			}
		}
		let pane = 1
		for (const input of this.inputs) {
			const existing = this.groups.get(input.instanceId)
			if (existing && existing.signature === signatureOf(input)) {
				existing.update(input.models)
			} else {
				existing?.dispose()
				this.groups.delete(input.instanceId)
				this.groups.set(
					input.instanceId,
					new IndicatorGroup(this.chart, main, input, pane, this.axis),
				)
			}
			if (!input.overlay) {
				this.groups.get(input.instanceId)?.moveToPane(pane)
				pane += 1
			}
		}
		this.resizePanes()
		this.observePanes()
	}

	private resizePanes(): void {
		const panes = this.chart.panes()
		panes.forEach((pane, index) => {
			pane.setStretchFactor(index === 0 ? 3 : 1)
		})
	}

	private handleCrosshair(parameter: MouseEventParams): void {
		this.hoverTime = typeof parameter.time === 'number' ? parameter.time : undefined
		if (!this.syncing) this.hoverListener?.(this.hoverTime)
		this.emit()
	}

	private emit(): void {
		const listener = this.crosshairListener
		if (!listener) return
		const time = this.hoverTime
		const bar =
			time === undefined ? this.bars.at(-1) : this.bars.find((item) => item.time === time)
		listener({
			time,
			bar,
			indicators: [...this.groups.values()].map((group) => ({
				instanceId: group.instanceId,
				pane: group.paneIndex(),
				entries: group.legend(time),
			})),
		})
	}

	dispose(): void {
		this.observer.disconnect()
		this.controller.dispose()
		for (const group of this.groups.values()) group.dispose()
		this.groups.clear()
	}
}
