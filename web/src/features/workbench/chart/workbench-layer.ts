import {
	createTextWatermark,
	CrosshairMode,
	HistogramSeries,
	LineSeries,
	LineStyle,
	PriceScaleMode,
} from 'lightweight-charts'
import type {
	IChartApi,
	IPriceLine,
	ISeriesApi,
	ITextWatermarkPluginApi,
	Logical,
	MouseEventParams,
	Time,
} from 'lightweight-charts'

import { CHART_FONTS } from '@/shared/charts'
import type { ChartColors } from '@/shared/charts'
import { rgbaToCss, rgbaToHex } from '../engine/colors'
import type { Bar } from '../engine/bar'

import type { TimeAxis } from '../drawings/time-axis'
import { marketClock } from '../engine/market-clock'
import { groupedNumber } from '../engine/format'
import { formatCountdown, zoneOffsetSeconds } from '../engine/time-format'
import { DEFAULT_SETTINGS } from '../state/chart-settings'
import type { ChartSettings } from '../state/chart-settings'

import { CountdownPrimitive, padToWidth } from './countdown-primitive'
import { CursorEffects } from './cursor-effects'
import type { EffectStyle } from './cursor-effects'
import { DrawingController } from './drawing-controller'
import type { ControllerEvents, ToolSpec, TrackedDrawing, ZoomBox } from './drawing-controller'
import type { SavedView } from '../state/viewport-store'
import { DrawingsPrimitive } from './drawing-primitive'
import type { ChartObject, DrawingStyle } from './drawing-primitive'
import { IndicatorGroup, signatureOf } from './indicator-group'
import type { IndicatorInput } from './indicator-group'
import type {
	ChartType,
	CompareInput,
	PriceLevel,
	CrosshairSnapshot,
	CursorPoint,
	Gutter,
	PriceHover,
	CursorMode,
	PriceMarker,
	ScaleMode,
	ScaleOptions,
} from './layer-types'
import type { MagnetMode } from './magnet'
import {
	applyMainColors,
	createMainSeries,
	futureSlots,
	mainSeriesData,
	samePaints,
	alphaHex,
} from './main-series'
import type { CandleStyle } from './main-series'
import { chartOptionsFrom } from './settings-options'
import type { MainSeries } from './main-series'
import { CURSOR_ATTRIBUTE, installCursorStyles } from './cursor-styles'
import { asTime, realTime, setTimeShift } from './time'
import { latestInView, toLogicalRange, toSavedView, zoomedRange } from './view-range'
import { futureBars, rightSpace } from './future-reach'
import type { LogicalRange } from './view-range'

const LINES: Readonly<Record<CursorMode, { vert: boolean; horz: boolean }>> = {
	cross: { vert: true, horz: true },
	horizontal: { vert: false, horz: true },
	vertical: { vert: true, horz: false },
	dot: { vert: true, horz: true },
	arrow: { vert: false, horz: false },
	demonstration: { vert: true, horz: true },
	magic: { vert: true, horz: true },
	eraser: { vert: true, horz: true },
}

const HIDDEN_CROSSHAIR: ReadonlySet<CursorMode> = new Set(['arrow'])

const COUNTDOWN_GRACE = 5
const untilNextSecond = (): number => 1005 - (marketClock.now() % 1000)
const RIGHT_MARGIN = 10
const isSubMinute = (step: number): boolean => step < 60
const VIEW_SAVE_MS = 300
const COUNTDOWN_PAD = 5
const KEYBOARD_MARGIN = 0.2

const barAt = (bars: readonly Bar[], time: number): Bar | undefined => {
	let low = 0
	let high = bars.length - 1
	while (low <= high) {
		const mid = (low + high) >> 1
		const bar = bars[mid]
		if (!bar) return undefined
		if (bar.time === time) return bar
		if (bar.time < time) low = mid + 1
		else high = mid - 1
	}
	return undefined
}

export class WorkbenchLayer {
	private readonly chart: IChartApi
	private main: MainSeries | undefined
	private volume: ISeriesApi<'Histogram'> | undefined
	private future: ISeriesApi<'Line'> | undefined
	private bars: Bar[] = []
	private compareInputs: CompareInput[] = []
	private compareSeries = new Map<string, ISeriesApi<'Line'>>()
	private type: ChartType = 'candles'
	private showVolume = true
	private autoScale = true
	private colors: ChartColors | undefined
	private groups = new Map<string, IndicatorGroup>()
	private paints: ReadonlyMap<number, string> = new Map()
	private inputs: IndicatorInput[] = []
	private crosshairListener: ((snapshot: CrosshairSnapshot) => void) | undefined
	private olderListener: (() => void) | undefined
	private pendingStart: number | undefined
	private viewKey: string | undefined
	private pendingView: SavedView | undefined
	private viewTimer: number | undefined
	private viewListener: ((key: string, view: SavedView) => void) | undefined
	private hoverTime: number | undefined
	private hoverListener: ((time: number | undefined) => void) | undefined
	private syncing = false
	private precision: number | undefined
	private axis: TimeAxis = { times: [], step: 60 }
	private readonly drawings = new DrawingsPrimitive(() => this.drawingStyle)
	private readonly controller: DrawingController
	private readonly observer: ResizeObserver
	private layoutListener: ((tops: number[]) => void) | undefined
	private tops: number[] = []
	private markers: PriceMarker[] = []
	private markerLines: IPriceLine[] = []
	private clickListener: ((time: number | undefined) => void) | undefined
	private settings: ChartSettings = DEFAULT_SETTINGS
	private cursorMode: CursorMode = 'cross'
	private rightBars = RIGHT_MARGIN
	private futureReach = 0
	private magnetMode: MagnetMode = 'off'
	private levels: PriceLevel[] = []
	private levelLines: IPriceLine[] = []
	private highLowTitles: { high: string; low: string } | undefined
	private watermark: ITextWatermarkPluginApi<Time> | undefined
	private watermarkText: string | undefined
	private readonly countdown = new CountdownPrimitive()
	private latestVisible: boolean | undefined
	private latestListener: ((visible: boolean) => void) | undefined
	private gutter: Gutter = { right: 0, bottom: 0 }
	private gutterListener: ((gutter: Gutter) => void) | undefined
	private pointerListener: ((point: CursorPoint | undefined) => void) | undefined
	private rangeListener: ((range: LogicalRange | undefined) => void) | undefined
	private readonly effects: CursorEffects
	private snapIndicators = false
	private countdownTimer: number | undefined
	private scaleLostListener: (() => void) | undefined
	private priceHoverListener: ((hover: PriceHover | undefined) => void) | undefined
	private extremesFrame: number | undefined

	constructor(chart: IChartApi) {
		this.chart = chart
		this.controller = new DrawingController(chart)
		this.effects = new CursorEffects(chart.chartElement(), this.effectStyle)
		this.controller.setSnapExtras((time) => this.indicatorLevels(time))
		this.observer = new ResizeObserver(() => this.measure())
		chart.applyOptions({ timeScale: { rightOffset: this.rightBars } })
		chart.subscribeCrosshairMove((parameter) => this.handleCrosshair(parameter))
		chart.subscribeClick((parameter) => {
			const time = parameter.time
			this.clickListener?.(typeof time === 'number' ? realTime(time) : undefined)
		})
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => this.captureView(range))
		chart
			.timeScale()
			.subscribeVisibleLogicalRangeChange((range) => this.checkScaleVisible(range))
		chart.chartElement().addEventListener('wheel', this.recheck)
		window.addEventListener('pointerup', this.recheck)
		chart.timeScale().subscribeVisibleLogicalRangeChange(() => this.scheduleExtremes())
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => this.checkLatest(range))
		chart.timeScale().subscribeSizeChange(() => this.measureGutter())
		chart
			.timeScale()
			.subscribeVisibleLogicalRangeChange((range) => this.rangeListener?.(range ?? undefined))
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
			const first = this.bars[0]
			if (!range || !first || range.from > 100) return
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
		this.applyChartSettings()
	}

	setSettings(settings: ChartSettings): void {
		const previous = this.settings
		this.settings = settings
		this.rightBars = rightSpace(settings.canvas.marginRight, this.futureReach)
		const shifted = setTimeShift(
			zoneOffsetSeconds(marketClock.now() / 1000, settings.symbol.timezone),
		)
		this.applyChartSettings()
		if (shifted || this.styleChanged(previous, settings)) {
			this.restyleMain()
			this.pushData()
			this.syncCompare()
			this.applyVolume()
		}
		this.applyVolumeHeight()
		this.controller.setMagnet(this.magnetMode, settings.canvas.magnetRange)
		this.applyMainLabels()
		this.applyLevels()
		this.applyMarkers()
		this.applyWatermark()
		this.syncCountdown()
		this.drawings.refresh()
		this.effects.setStyle(this.effectStyle)
	}

	private styleChanged(previous: ChartSettings, next: ChartSettings): boolean {
		const before = previous.symbol
		const after = next.symbol
		return (
			before.colorByPrevClose !== after.colorByPrevClose ||
			before.body !== after.body ||
			before.borders !== after.borders ||
			before.wick !== after.wick ||
			previous.canvas.areaOpacity !== next.canvas.areaOpacity ||
			previous.canvas.volumeOpacity !== next.canvas.volumeOpacity
		)
	}

	private get fontFamily(): string {
		return CHART_FONTS[this.settings.canvas.font]
	}

	private get effectStyle(): EffectStyle {
		return { pen: this.settings.canvas.penColor, font: this.fontFamily }
	}

	private get drawingStyle(): DrawingStyle {
		const { handleSize, handleReach, lineReach, drawingAccent, levelColor } =
			this.settings.canvas
		return {
			handleSize,
			handleReach,
			lineReach,
			accent: rgbaToCss(drawingAccent),
			surface: this.colors?.background ?? rgbaToCss(levelColor),
			ink: this.colors?.text ?? rgbaToCss(levelColor),
			font: this.fontFamily,
		}
	}

	private get candleStyle(): CandleStyle {
		const { colorByPrevClose, body, borders, wick } = this.settings.symbol
		return {
			byPrevClose: colorByPrevClose,
			body,
			borders,
			wick,
			fill: this.settings.canvas.areaOpacity,
		}
	}

	private applyChartSettings(): void {
		this.chart.applyOptions(chartOptionsFrom(this.settings, this.axis.step < 60))
		this.chart.applyOptions({ timeScale: { rightOffset: this.rightBars } })
		this.applyCursor()
	}

	private applyMainLabels(): void {
		const mode = this.settings.scales.symbolLabel
		this.main?.applyOptions({
			lastValueVisible: mode === 'value' || mode === 'valueLine',
			priceLineVisible: mode === 'line' || mode === 'valueLine',
		})
	}

	setLevels(
		levels: readonly PriceLevel[],
		highLow: { high: string; low: string } | undefined,
	): void {
		this.levels = [...levels]
		this.highLowTitles = highLow
		this.applyLevels()
	}

	private visibleExtremes(): { high: number; low: number } | undefined {
		const range = this.chart.timeScale().getVisibleLogicalRange()
		if (!range || this.bars.length === 0) return undefined
		const from = Math.max(0, Math.floor(range.from))
		const to = Math.min(this.bars.length - 1, Math.ceil(range.to))
		let high = -Infinity
		let low = Infinity
		for (let index = from; index <= to; index += 1) {
			const bar = this.bars[index]
			if (!bar) continue
			high = Math.max(high, bar.high)
			low = Math.min(low, bar.low)
		}
		return Number.isFinite(high) && Number.isFinite(low) ? { high, low } : undefined
	}

	private scheduleExtremes(): void {
		if (this.settings.scales.highLow !== 'line' || this.extremesFrame !== undefined) return
		this.extremesFrame = requestAnimationFrame(() => {
			this.extremesFrame = undefined
			this.applyLevels()
		})
	}

	private applyLevels(): void {
		const main = this.main
		if (!main) return
		for (const line of this.levelLines) main.removePriceLine(line)
		const wanted: PriceLevel[] = this.levels.filter((level) => {
			const scales = this.settings.scales
			if (level.kind === 'prevClose') return scales.prevDayClose === 'line'
			return scales.bidAsk === 'line'
		})
		const titles = this.highLowTitles
		const extremes =
			this.settings.scales.highLow === 'line' ? this.visibleExtremes() : undefined
		if (titles && extremes) {
			wanted.push(
				{ kind: 'high', price: extremes.high, title: titles.high },
				{ kind: 'low', price: extremes.low, title: titles.low },
			)
		}
		this.levelLines = wanted.map((level) =>
			main.createPriceLine({
				price: level.price,
				title: level.title,
				color: rgbaToCss(this.settings.canvas.levelColor),
				lineWidth: 1,
				lineStyle: LineStyle.Dotted,
				axisLabelVisible: true,
			}),
		)
	}

	setWatermark(text: string | undefined): void {
		this.watermarkText = text
		this.applyWatermark()
	}

	private applyWatermark(): void {
		const text = this.settings.canvas.watermark === 'hidden' ? undefined : this.watermarkText
		if (!text || !this.main) {
			this.watermark?.detach()
			this.watermark = undefined
			return
		}
		const { watermarkOpacity, watermarkSize } = this.settings.canvas
		const color = `${this.colors?.text ?? rgbaToHex(this.settings.canvas.levelColor)}${alphaHex(watermarkOpacity)}`
		const lines = [{ text, color, fontSize: watermarkSize }]
		if (this.watermark) {
			this.watermark.applyOptions({ lines })
			return
		}
		const pane = this.chart.panes()[0]
		if (!pane) return
		this.watermark = createTextWatermark(pane, {
			horzAlign: 'center',
			vertAlign: 'center',
			lines,
		})
	}

	private syncCountdown(): void {
		window.clearTimeout(this.countdownTimer)
		this.countdownTimer = undefined
		if (!this.settings.scales.countdown) {
			this.countdown.set(undefined)
			return
		}
		this.tickCountdown()
		this.countdownTimer = window.setTimeout(() => this.syncCountdown(), untilNextSecond())
	}

	private tickCountdown(): void {
		const last = this.bars.at(-1)
		const step = this.axis.step
		if (!last || !(step > 1)) {
			this.countdown.set(undefined)
			return
		}
		const remaining = Math.min((last.end ?? last.time + step) - marketClock.now() / 1000, step)
		if (remaining < -COUNTDOWN_GRACE) {
			this.countdown.set(undefined)
			return
		}
		this.countdown.set({
			price: last.close,
			text: padToWidth(
				formatCountdown(Math.ceil(remaining)),
				groupedNumber(last.close, this.precision ?? 2),
				`${String(this.settings.canvas.textSize)}px ${this.fontFamily}`,
			),
			color:
				(last.close >= last.open ? this.colors?.bodyUp : this.colors?.bodyDown) ??
				rgbaToCss(this.settings.canvas.levelColor),
			offset: this.settings.canvas.textSize + COUNTDOWN_PAD,
		})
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
		const rewound = (bars.at(-1)?.time ?? 0) < (previous.at(-1)?.time ?? 0)
		const range = this.chart.timeScale().getVisibleLogicalRange()
		const prepended =
			previous[0] && first ? bars.findIndex((bar) => bar.time === previous[0]?.time) : 0
		if (!this.main) this.rebuildMain()
		else if (!this.appendTail(previous)) this.pushData()
		if (this.pendingStart !== undefined && prepended > 0) {
			this.applyPendingRange()
		} else if (range && prepended > 0) {
			this.chart
				.timeScale()
				.setVisibleLogicalRange({ from: range.from + prepended, to: range.to + prepended })
		} else if (previous.length === 0 && this.restoreView()) {
			this.restoreAutoScale()
		} else if (previous.length === 0 || rewound) {
			this.chart.timeScale().scrollToPosition(this.rightBars, false)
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
		const changed = isSubMinute(axis.step) !== isSubMinute(this.axis.step)
		this.axis = axis
		if (changed) this.applyChartSettings()
		this.drawings.setAxis(axis)
		this.controller.setAxis(axis)
		for (const group of this.groups.values()) group.setAxis(axis)
	}

	onGutter(listener: (gutter: Gutter) => void): void {
		this.gutterListener = listener
		this.measureGutter()
	}

	private measureGutter(): void {
		const right = Math.round(this.chart.priceScale('right').width())
		const bottom = Math.round(this.chart.timeScale().height())
		if (right === this.gutter.right && bottom === this.gutter.bottom) return
		this.gutter = { right, bottom }
		this.gutterListener?.(this.gutter)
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
		this.paintCursor()
		requestAnimationFrame(() => this.measure())
	}

	setObjects(
		objects: readonly ChartObject[],
		tracked: ReadonlyMap<string, TrackedDrawing>,
	): void {
		this.drawings.setObjects(objects)
		this.controller.setTracked(tracked)
	}

	setTool(tool: ToolSpec | undefined): void {
		this.controller.setTool(tool)
	}

	setMagnet(mode: MagnetMode): void {
		this.magnetMode = mode
		this.controller.setMagnet(mode, this.settings.canvas.magnetRange)
	}

	setSnapIndicators(enabled: boolean): void {
		this.snapIndicators = enabled
	}

	private indicatorLevels(time: number): number[] {
		if (!this.snapIndicators) return []
		return [...this.groups.values()]
			.filter((group) => group.paneIndex() === 0)
			.flatMap((group) => group.legend(time))
			.flatMap((entry) => (entry.value === undefined ? [] : [entry.value]))
	}

	setStay(enabled: boolean): void {
		this.controller.setStay(enabled)
	}

	setZoom(enabled: boolean): void {
		this.controller.setZoom(enabled)
	}

	onPricePan(listener: () => void): void {
		this.controller.onPan(listener)
	}

	onScaleLost(listener: () => void): void {
		this.scaleLostListener = listener
	}

	private readonly recheck = (): void => {
		this.checkScaleVisible(this.chart.timeScale().getVisibleLogicalRange())
	}

	private checkScaleVisible(range: LogicalRange | null): void {
		if (this.autoScale || !range || this.bars.length === 0) return
		const prices = this.chart.priceScale('right').getVisibleRange()
		if (!prices) return
		const from = Math.max(0, Math.floor(range.from))
		const to = Math.min(this.bars.length - 1, Math.ceil(range.to))
		let inside = 0
		let total = 0
		for (let index = from; index <= to; index += 1) {
			const bar = this.bars[index]
			if (!bar) continue
			total += 1
			if (bar.high >= prices.from && bar.low <= prices.to) inside += 1
		}
		if (total > 0 && inside * 2 < total) this.scaleLostListener?.()
	}

	onZoomBox(listener: (box: ZoomBox | undefined) => void): void {
		this.controller.onZoomBox(listener)
	}

	setCursor(mode: CursorMode): void {
		this.cursorMode = mode
		this.applyCursor()
	}

	private applyCursor(): void {
		const mode = this.cursorMode
		this.controller.setEraser(mode === 'eraser')
		this.controller.setDemonstration(mode === 'demonstration')
		const allowed = this.settings.canvas.cursorLines
		const lines = LINES[mode]
		const hidden = HIDDEN_CROSSHAIR.has(mode)
		this.effects.setMode(mode === 'demonstration' || mode === 'magic' ? mode : undefined)
		this.chart.applyOptions({
			crosshair: {
				mode: hidden ? CrosshairMode.Hidden : CrosshairMode.Normal,
				vertLine: { visible: lines.vert && allowed },
				horzLine: { visible: lines.horz && allowed },
			},
		})
		this.paintCursor()
	}

	private paintCursor(): void {
		const { cursorInk, cursorHalo } = this.settings.canvas
		installCursorStyles({ ink: cursorInk, halo: cursorHalo })
		for (const pane of this.chart.panes()) {
			pane.getHTMLElement()?.setAttribute(CURSOR_ATTRIBUTE, this.cursorMode)
		}
	}

	setSelected(id: string | undefined): void {
		this.controller.setSelected(id)
	}

	onDrawing(events: ControllerEvents): void {
		this.controller.on(events)
	}

	setIndicators(inputs: IndicatorInput[]): void {
		const paints = new Map<number, string>()
		for (const input of inputs) {
			for (const model of input.models) {
				if (model.kind === 'paintbar')
					for (const [time, color] of model.colors) paints.set(time, color)
			}
		}
		const repaint = !samePaints(this.paints, paints)
		this.paints = paints
		this.inputs = inputs.map((input) => ({
			...input,
			models: input.models.filter((model) => model.kind !== 'paintbar'),
		}))
		this.reachFuture()
		if (repaint) {
			this.main?.setData(
				mainSeriesData(this.type, this.bars, this.colors, this.candleStyle, this.paints),
			)
		}
		this.syncIndicators()
		this.emit()
	}

	private reachFuture(): void {
		const future = futureBars(
			this.inputs.flatMap((input) => input.models),
			this.bars.at(-1)?.time,
			this.axis.step,
		)
		if (future === this.futureReach) return
		this.futureReach = future
		const space = rightSpace(this.settings.canvas.marginRight, future)
		if (space === this.rightBars) return
		const following = this.latestVisible
		this.rightBars = space
		this.chart.applyOptions({ timeScale: { rightOffset: space } })
		if (following) this.chart.timeScale().scrollToPosition(space, false)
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
		this.chart.timeScale().setVisibleLogicalRange({
			from: index - 0.5,
			to: this.bars.length - 1 + this.rightBars,
		})
		if (first.time > start) {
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
			to: Math.max(this.bars.length - 1, 0) + this.rightBars,
		})
	}

	scrollToLatest(): void {
		this.restoreAutoScale()
		this.chart.timeScale().scrollToPosition(this.rightBars, true)
	}

	private rebuildMain(): void {
		for (const group of this.groups.values()) group.dispose()
		this.groups.clear()
		if (this.main) this.chart.removeSeries(this.main)
		this.main = createMainSeries(this.chart, this.type)
		this.main.attachPrimitive(this.drawings)
		this.main.attachPrimitive(this.countdown)
		this.controller.attach(this.main, this.drawings)
		this.applyPrecision()
		this.restyleMain()
		this.ensureVolume()
		this.pushData()
		this.syncIndicators()
		this.markerLines = []
		this.levelLines = []
		this.applyMarkers()
		this.applyMainLabels()
		this.applyLevels()
		this.applyWatermark()
		this.syncCountdown()
		this.syncCompare()
	}

	moveCursor(target: number | 'first' | 'last'): void {
		const main = this.main
		const count = this.bars.length
		if (!main || count === 0) return
		const current =
			this.hoverTime === undefined
				? count - 1
				: this.bars.findIndex((bar) => bar.time === this.hoverTime)
		const wanted =
			target === 'first'
				? 0
				: target === 'last'
					? count - 1
					: (current < 0 ? count - 1 : current) + target
		const index = Math.min(Math.max(wanted, 0), count - 1)
		const bar = this.bars[index]
		if (!bar) return
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		if (range && (index < range.from || index > range.to)) {
			const span = range.to - range.from
			const from =
				index < range.from
					? index - span * KEYBOARD_MARGIN
					: index - span * (1 - KEYBOARD_MARGIN)
			timeScale.setVisibleLogicalRange({ from, to: from + span })
		}
		this.chart.setCrosshairPosition(bar.close, asTime(bar.time), main)
	}

	onRange(listener: (range: LogicalRange | undefined) => void): void {
		this.rangeListener = listener
		listener(this.chart.timeScale().getVisibleLogicalRange() ?? undefined)
	}

	setRange(range: LogicalRange): void {
		this.chart.timeScale().setVisibleLogicalRange(range)
	}

	clearCursor(): void {
		this.chart.clearCrosshairPosition()
	}

	onLatestVisible(listener: (visible: boolean) => void): void {
		this.latestListener = listener
		if (this.latestVisible !== undefined) listener(this.latestVisible)
	}

	private checkLatest(range: LogicalRange | null): void {
		if (!range || this.bars.length === 0) return
		const visible = latestInView(range, this.bars.length)
		if (visible === this.latestVisible) return
		this.latestVisible = visible
		this.latestListener?.(visible)
	}

	zoom(direction: 1 | -1): void {
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		if (range)
			timeScale.setVisibleLogicalRange(
				zoomedRange(range, direction, this.settings.canvas.zoomStep),
			)
	}

	scrollBars(direction: 1 | -1): void {
		const timeScale = this.chart.timeScale()
		const range = timeScale.getVisibleLogicalRange()
		if (!range) return
		const shift = Math.max(
			Math.round(((range.to - range.from) * this.settings.canvas.scrollShare) / 100),
			1,
		)
		timeScale.scrollToPosition(timeScale.scrollPosition() + direction * shift, true)
	}

	private applyMarkers(): void {
		const main = this.main
		if (!main) return
		for (const line of this.markerLines) main.removePriceLine(line)
		this.markerLines = this.markers.map((marker) =>
			main.createPriceLine({
				price: marker.price,
				title: marker.title,
				color: rgbaToCss(this.settings.canvas.markerColor),
				lineWidth: 1,
				lineStyle: LineStyle.Dashed,
				axisLabelVisible: true,
			}),
		)
	}

	private restyleMain(): void {
		if (this.colors && this.main)
			applyMainColors(
				this.main,
				this.type,
				this.colors,
				this.bars,
				this.axis.step,
				this.candleStyle,
			)
	}

	private pushData(): void {
		this.main?.setData(
			mainSeriesData(this.type, this.bars, this.colors, this.candleStyle, this.paints),
		)
		this.pushFuture()
		this.applyVolume()
		this.syncIndicators()
	}

	private pushFuture(): void {
		const series = this.future ?? this.createFuture()
		series.setData(futureSlots(this.bars, this.axis.step))
	}

	private createFuture(): ISeriesApi<'Line'> {
		const series = this.chart.addSeries(LineSeries, {
			color: 'transparent',
			lastValueVisible: false,
			priceLineVisible: false,
			crosshairMarkerVisible: false,
			autoscaleInfoProvider: () => null,
		})
		this.future = series
		return series
	}

	private appendTail(previous: readonly Bar[]): boolean {
		const main = this.main
		const bars = this.bars
		const last = bars.at(-1)
		const before = previous.at(-1)
		if (!main || !last || !before || this.type === 'heikin') return false
		const grew = bars.length - previous.length
		if (grew !== 0 && grew !== 1) return false
		if (bars[0]?.time !== previous[0]?.time) return false
		if (grew === 0 ? last.time !== before.time : bars[bars.length - 2]?.time !== before.time)
			return false
		const point = mainSeriesData(
			this.type,
			bars.slice(-2),
			this.colors,
			this.candleStyle,
			this.paints,
		).at(-1)
		if (!point) return false
		main.update(point)
		if (this.volume && this.showVolume) {
			this.volume.update({
				time: asTime(last.time),
				value: last.volume,
				color: this.volumeColor(last),
			})
		}
		if (grew === 1) this.pushFuture()
		this.syncIndicators()
		return true
	}

	private applyPrecision(): void {
		const digits = this.precision
		if (digits === undefined) return
		this.main?.applyOptions({
			priceFormat: {
				type: 'custom',
				formatter: (price: number) => groupedNumber(price, digits),
				minMove: 10 ** -digits,
			},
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
		this.applyVolumeHeight()
	}

	private applyVolumeHeight(): void {
		if (!this.volume) return
		const share = this.settings.canvas.volumeHeight / 100
		this.chart
			.priceScale('volume')
			.applyOptions({ scaleMargins: { top: 1 - share, bottom: 0 } })
	}

	private volumeColor(bar: Bar): string {
		const up = this.colors?.bodyUp ?? rgbaToHex(this.settings.trading.winColor)
		const down = this.colors?.bodyDown ?? rgbaToHex(this.settings.trading.lossColor)
		return `${bar.close >= bar.open ? up : down}${alphaHex(this.settings.canvas.volumeOpacity)}`
	}

	private applyVolume(): void {
		const volume = this.volume
		if (!volume) return
		volume.applyOptions({ visible: this.showVolume })
		if (!this.showVolume) return
		volume.setData(
			this.bars.map((bar) => ({
				time: asTime(bar.time),
				value: bar.volume,
				color: this.volumeColor(bar),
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
					new IndicatorGroup(
						this.chart,
						main,
						input,
						pane,
						this.axis,
						() => this.drawingStyle,
					),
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

	onPriceHover(listener: (hover: PriceHover | undefined) => void): void {
		this.priceHoverListener = listener
	}

	private emitPriceHover(parameter: MouseEventParams): void {
		const y = parameter.point?.y
		const price = y === undefined ? null : this.main?.coordinateToPrice(y)
		this.priceHoverListener?.(
			y === undefined || price === null || price === undefined
				? undefined
				: { y, price, axisWidth: this.chart.priceScale('right').width() },
		)
	}

	onPointer(listener: (point: CursorPoint | undefined) => void): void {
		this.pointerListener = listener
	}

	private emitPointer(parameter: MouseEventParams): void {
		const point = parameter.point
		const logical = parameter.logical
		if (!point || logical === undefined || this.bars.length === 0) {
			this.pointerListener?.(undefined)
			return
		}
		const index = Math.round(logical)
		const bar = this.bars[index]
		const x = this.chart.timeScale().logicalToCoordinate(index as Logical)
		const top = bar ? this.main?.priceToCoordinate(bar.high) : undefined
		const bottom = bar ? this.main?.priceToCoordinate(bar.low) : undefined
		this.pointerListener?.({
			x: x ?? point.x,
			y: point.y,
			pane: parameter.paneIndex ?? 0,
			top: top ?? undefined,
			bottom: bottom ?? undefined,
		})
	}

	private handleCrosshair(parameter: MouseEventParams): void {
		this.emitPointer(parameter)
		this.emitPriceHover(parameter)
		const time = typeof parameter.time === 'number' ? realTime(parameter.time) : undefined
		if (time === this.hoverTime) return
		this.hoverTime = time
		if (!this.syncing) this.hoverListener?.(this.hoverTime)
		this.emit()
	}

	private emit(): void {
		const listener = this.crosshairListener
		if (!listener) return
		const time = this.hoverTime
		const bar = time === undefined ? this.bars.at(-1) : barAt(this.bars, time)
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
		this.effects.dispose()
		window.clearTimeout(this.countdownTimer)
		if (this.extremesFrame !== undefined) cancelAnimationFrame(this.extremesFrame)
		this.observer.disconnect()
		window.removeEventListener('pointerup', this.recheck)
		this.controller.dispose()
		for (const group of this.groups.values()) group.dispose()
		this.groups.clear()
	}
}
