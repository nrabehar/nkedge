import type { IChartApi, Logical } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import { moveAnchorsTo } from '../drawings/move-anchors'
import { timeToLogical } from '../drawings/time-axis'
import type { TimeAxis } from '../drawings/time-axis'
import type { Bar } from '../engine/bar'
import { marketClock } from '../engine/market-clock'
import { sessionBands } from '../engine/sessions'
import { rgbaToCss } from '../engine/colors'
import { zoneOffsetSeconds } from '../engine/time-format'
import { DEFAULT_SETTINGS } from '../state/chart-settings'
import type { ChartSettings } from '../state/chart-settings'
import type { SavedView } from '../state/viewport-store'

import { CursorEffects } from './cursor-effects'
import { DrawingController } from './drawing-controller'
import type {
	Anchors,
	ControllerEvents,
	ToolSpec,
	TrackedDrawing,
	ZoomBox,
} from './drawing-controller'
import { DrawingsPrimitive } from './drawing-primitive'
import type { ChartObject } from './drawing-primitive'
import { futureBars, rightSpace } from './future-reach'
import type { IndicatorInput } from './indicator-group'
import type {
	ChartSpot,
	ChartType,
	CompareInput,
	CrosshairSnapshot,
	CursorMode,
	CursorPoint,
	Gutter,
	PriceHover,
	PriceLevel,
	PriceMarker,
	ScaleMode,
	ScaleOptions,
} from './layer-types'
import { CompareOverlay } from './layer/compare-overlay'
import { CountdownClock } from './layer/countdown-clock'
import { CrosshairTracker } from './layer/crosshair-tracker'
import { CursorPainter } from './layer/cursor-painter'
import { IndicatorPanes } from './layer/indicator-panes'
import { MainPainter } from './layer/main-painter'
import type { CursorTarget } from './layer/navigation'
import { paintsOf, withoutPaints } from './layer/paint-bars'
import { PaneLayout } from './layer/pane-layout'
import { PriceOverlays } from './layer/price-overlays'
import { fontFamilyOf } from './layer/styles'
import { drawingStyleOf, effectStyleOf, styleChanged } from './layer/styles'
import { TimeNavigator } from './layer/time-navigator'
import { ViewportMemory } from './layer/viewport-memory'
import type { MagnetMode } from './magnet'
import { MeasureGesture } from './measure-gesture'
import type { MeasureBox } from './measure-gesture'
import { samePaints } from './main-series'
import { SessionPrimitive } from './session-primitive'
import { chartOptionsFrom } from './settings-options'
import { realTime, setTimeShift } from './time'
import type { LogicalRange } from './view-range'

const SESSION_NAMES = { tokyo: 'Tokyo', london: 'London', newYork: 'New York' } as const
const RIGHT_MARGIN = 10
const isSubMinute = (step: number): boolean => step < 60

export class WorkbenchLayer {
	private readonly chart: IChartApi
	private bars: Bar[] = []
	private colors: ChartColors | undefined
	private inputs: IndicatorInput[] = []
	private axis: TimeAxis = { times: [], step: 60 }
	private readonly viewListeners = new Set<() => void>()
	private clickListener: ((time: number | undefined) => void) | undefined
	private settings: ChartSettings = DEFAULT_SETTINGS
	private rightBars = RIGHT_MARGIN
	private futureReach = 0
	private magnetMode: MagnetMode = 'off'
	private snapIndicators = false
	private readonly drawings = new DrawingsPrimitive(() => this.drawingStyle())
	private readonly sessions = new SessionPrimitive()
	private sessionTimes: readonly number[] = []
	private readonly controller: DrawingController
	private readonly measuring: MeasureGesture
	private readonly effects: CursorEffects
	private readonly cursor: CursorPainter
	private readonly painter: MainPainter
	private readonly overlays: PriceOverlays
	private readonly panes: PaneLayout
	private readonly indicators: IndicatorPanes
	private readonly crosshair: CrosshairTracker
	private readonly navigator: TimeNavigator
	private readonly compare: CompareOverlay
	private readonly viewport = new ViewportMemory()
	private readonly countdown = new CountdownClock(() => ({
		last: this.bars.at(-1),
		step: this.axis.step,
		digits: this.painter.digits ?? 2,
		settings: this.settings,
		colors: this.colors,
	}))

	constructor(chart: IChartApi) {
		this.chart = chart
		this.measuring = new MeasureGesture(chart.chartElement(), (event) =>
			this.controller.spotAt(event),
		)
		this.controller = new DrawingController(chart)
		this.effects = new CursorEffects(chart.chartElement(), effectStyleOf(this.settings))
		this.cursor = new CursorPainter(chart, this.controller, this.effects)
		this.painter = new MainPainter(chart, () => ({
			bars: this.bars,
			step: this.axis.step,
			colors: this.colors,
			settings: this.settings,
		}))
		this.overlays = new PriceOverlays(chart, () => ({
			main: this.painter.series,
			bars: this.bars,
			settings: this.settings,
			colors: this.colors,
		}))
		this.panes = new PaneLayout(chart)
		this.indicators = new IndicatorPanes(chart, () => this.drawingStyle())
		this.crosshair = new CrosshairTracker(chart, () => ({
			bars: this.bars,
			main: this.painter.series,
			indicators: (time) => this.indicators.snapshots(time),
		}))
		this.navigator = new TimeNavigator(chart, () => ({
			bars: this.bars,
			rightBars: this.rightBars,
			canvas: this.settings.canvas,
		}))
		this.compare = new CompareOverlay(chart)
		this.controller.setSnapExtras((time) => this.indicatorLevels(time))
		chart.applyOptions({ timeScale: { rightOffset: this.rightBars } })
		chart.subscribeClick((parameter) => {
			const time = parameter.time
			this.clickListener?.(typeof time === 'number' ? realTime(time) : undefined)
		})
		chart.chartElement().addEventListener('wheel', this.recheck)
		window.addEventListener('pointerup', this.recheck)
		chart.timeScale().subscribeVisibleLogicalRangeChange((range) => this.onRange(range))
	}

	private onRange(range: LogicalRange | null): void {
		this.viewport.capture(range, this.bars)
		this.navigator.checkScaleVisible(range)
		this.overlays.scheduleExtremes()
		this.navigator.checkLatest(range)
		this.navigator.checkOlder(range)
		for (const listener of this.viewListeners) listener()
	}

	private readonly recheck = (): void => {
		this.navigator.checkScaleVisible(this.chart.timeScale().getVisibleLogicalRange())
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
		this.painter.restyle()
		this.painter.showVolume()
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
		if (shifted || styleChanged(previous, settings)) {
			const following = this.navigator.followingLatest
			this.painter.restyle()
			this.pushData()
			this.syncCompare()
			this.painter.showVolume()
			this.navigator.keepLatest(following)
		}
		this.painter.applyVolumeHeight()
		this.controller.setMagnet(this.magnetMode, settings.canvas.magnetRange)
		this.painter.applyLabels()
		this.overlays.applyAll()
		this.countdown.sync()
		this.drawings.refresh()
		this.effects.setStyle(effectStyleOf(settings))
		this.sessionTimes = []
		this.syncSessions()
	}

	private syncSessions(): void {
		const { canvas } = this.settings
		const { times, step } = this.axis
		const same = times.length === this.sessionTimes.length && times[0] === this.sessionTimes[0]
		if (same && times.length > 0) return
		this.sessionTimes = times
		if (!canvas.sessions) return this.sessions.set([], undefined)
		this.sessions.set(sessionBands(times, step), {
			colors: {
				tokyo: rgbaToCss(canvas.tokyoColor),
				london: rgbaToCss(canvas.londonColor),
				newYork: rgbaToCss(canvas.newYorkColor),
			},
			names: SESSION_NAMES,
			font: `${String(canvas.textSize - 1)}px ${fontFamilyOf(this.settings)}`,
			ink: this.colors?.text ?? '',
		})
	}

	private drawingStyle() {
		return drawingStyleOf(this.settings, this.colors)
	}

	private applyChartSettings(): void {
		this.chart.applyOptions(chartOptionsFrom(this.settings, this.axis.step < 60))
		this.chart.applyOptions({ timeScale: { rightOffset: this.rightBars } })
		this.cursor.apply(this.settings)
	}

	setChartType(type: ChartType): void {
		if (type === this.painter.type && this.painter.series) return
		this.painter.type = type
		this.rebuildMain()
	}

	setCompare(lines: readonly CompareInput[]): void {
		this.compare.set(lines)
		this.syncCompare()
	}

	private syncCompare(): void {
		if (this.painter.series) this.compare.sync()
	}

	setBars(bars: Bar[]): void {
		const previous = this.bars
		const following = previous.length > 0 && this.navigator.followingLatest
		this.bars = bars
		this.controller.setBars(bars)
		const range = this.chart.timeScale().getVisibleLogicalRange()
		if (!this.painter.series) this.rebuildMain()
		else if (this.painter.appendTail(previous)) this.syncIndicators()
		else this.pushData()
		this.navigator.followBars(previous, range, () => this.viewport.restore(this.chart, bars))
		this.navigator.keepLatest(following)
		this.crosshair.emit()
	}

	setViewport(key: string | undefined, saved: SavedView | undefined): void {
		this.viewport.set(key, saved)
		if (this.bars.length > 0) this.viewport.restore(this.chart, this.bars)
	}

	setAxis(axis: TimeAxis): void {
		const changed = isSubMinute(axis.step) !== isSubMinute(this.axis.step)
		this.axis = axis
		if (changed) this.applyChartSettings()
		this.drawings.setAxis(axis)
		this.controller.setAxis(axis)
		this.indicators.setAxis(axis)
		this.syncSessions()
	}

	setIndicators(inputs: IndicatorInput[]): void {
		const paints = paintsOf(inputs)
		const repaint = !samePaints(this.painter.paints, paints)
		this.painter.paints = paints
		this.inputs = withoutPaints(inputs)
		this.reachFuture()
		if (repaint) this.painter.setData()
		this.syncIndicators()
		this.crosshair.emit()
	}

	private reachFuture(): void {
		const models = this.inputs.flatMap((input) => input.models)
		const future = futureBars(models, this.bars.at(-1)?.time, this.axis.step)
		if (future === this.futureReach) return
		this.futureReach = future
		const space = rightSpace(this.settings.canvas.marginRight, future)
		if (space === this.rightBars) return
		const following = this.navigator.followingLatest
		this.rightBars = space
		this.chart.applyOptions({ timeScale: { rightOffset: space } })
		if (following) this.chart.timeScale().scrollToPosition(space, false)
	}

	private rebuildMain(): void {
		this.indicators.clear()
		const main = this.painter.rebuild()
		main.attachPrimitive(this.drawings)
		main.attachPrimitive(this.countdown.primitive)
		main.attachPrimitive(this.sessions)
		this.controller.attach(main, this.drawings)
		this.painter.applyPrecision()
		this.painter.restyle()
		this.painter.ensureVolume()
		this.pushData()
		this.syncIndicators()
		this.overlays.forgetLines()
		this.painter.applyLabels()
		this.overlays.applyAll()
		this.countdown.sync()
		this.syncCompare()
	}

	private pushData(): void {
		this.painter.pushAll()
		this.syncIndicators()
	}

	private syncIndicators(): void {
		const main = this.painter.series
		if (!main) return
		this.indicators.sync(main, this.inputs, this.axis)
		this.panes.stretch()
		this.panes.observe()
		this.cursor.paint(this.settings)
		this.panes.measureSoon()
	}

	private indicatorLevels(time: number): number[] {
		return this.snapIndicators ? this.indicators.mainPaneValues(time) : []
	}

	setMagnet(mode: MagnetMode): void {
		this.magnetMode = mode
		this.controller.setMagnet(mode, this.settings.canvas.magnetRange)
	}

	setObjects(
		objects: readonly ChartObject[],
		tracked: ReadonlyMap<string, TrackedDrawing>,
	): void {
		this.drawings.setObjects(objects)
		this.controller.setTracked(tracked)
	}

	setSnapIndicators = (enabled: boolean) => {
		this.snapIndicators = enabled
	}
	onClick = (listener: (time: number | undefined) => void) => {
		this.clickListener = listener
	}
	onView = (listener: () => void): (() => void) => {
		this.viewListeners.add(listener)
		return () => {
			this.viewListeners.delete(listener)
		}
	}
	xOf = (time: number): number | undefined => {
		const logical = timeToLogical(this.axis, time)
		if (logical === undefined) return undefined
		return this.chart.timeScale().logicalToCoordinate(logical as Logical) ?? undefined
	}
	onPaint = (listener: () => void): (() => void) => this.drawings.onPaint(listener)
	yOf = (price: number): number | undefined =>
		this.painter.series?.priceToCoordinate(price) ?? undefined
	priceAt = (y: number): number | undefined =>
		this.painter.series?.coordinateToPrice(y) ?? undefined
	spotAt = (event: MouseEvent): ChartSpot | undefined => this.controller.spotAt(event)
	cursorSpot = (): ChartSpot | undefined => this.controller.cursorSpot()
	anchorsAt = (
		anchors: Anchors,
		target: { time: number; price: number },
		scaled: boolean,
	): Anchors => moveAnchorsTo(anchors, this.axis, target, scaled)
	nudged = (drawing: TrackedDrawing, bars: number, pixels: number): Anchors | undefined =>
		this.controller.nudged(drawing, bars, pixels)
	onMeasure = (listener: (box: MeasureBox | undefined) => void) => this.measuring.onBox(listener)
	clearMeasure = () => this.measuring.clear()
	setCursor = (mode: CursorMode): void => this.cursor.setMode(mode, this.settings)
	setLevels = (
		levels: readonly PriceLevel[],
		highLow: { high: string; low: string } | undefined,
	) => this.overlays.setLevels(levels, highLow)
	setPriceMarkers = (markers: readonly PriceMarker[]) => this.overlays.setMarkers(markers)
	setWatermark = (text: string | undefined) => this.overlays.setWatermark(text)
	onViewport = (listener: (key: string, view: SavedView) => void) =>
		this.viewport.onSave(listener)
	onCrosshair = (listener: (snapshot: CrosshairSnapshot) => void) =>
		this.crosshair.onSnapshot(listener)
	onHover = (listener: (time: number | undefined) => void) => this.crosshair.onHover(listener)
	onPointer = (listener: (point: CursorPoint | undefined) => void) =>
		this.crosshair.onPointer(listener)
	onPriceHover = (listener: (hover: PriceHover | undefined) => void) =>
		this.crosshair.onPriceHover(listener)
	setSyncCrosshair = (time: number | undefined) => this.crosshair.syncTo(time)
	moveCursor = (target: CursorTarget) =>
		this.navigator.moveCursor(target, this.painter.series, this.crosshair.time)
	clearCursor = () => this.chart.clearCrosshairPosition()
	onGutter = (listener: (gutter: Gutter) => void) => this.panes.onGutter(listener)
	onLayout = (listener: (tops: number[]) => void) => this.panes.onLayout(listener)
	setTool = (tool: ToolSpec | undefined) => this.controller.setTool(tool)
	setStay = (enabled: boolean) => this.controller.setStay(enabled)
	setZoom = (enabled: boolean) => this.controller.setZoom(enabled)
	setSelected = (id: string | undefined) => this.controller.setSelected(id)
	onDrawing = (events: ControllerEvents) => this.controller.on(events)
	onPricePan = (listener: () => void) => this.controller.onPan(listener)
	onZoomBox = (listener: (box: ZoomBox | undefined) => void) =>
		this.controller.onZoomBox(listener)
	onNeedOlder = (listener: () => void) => this.navigator.onNeedOlder(listener)
	onLatestVisible = (listener: (visible: boolean) => void) =>
		this.navigator.onLatestVisible(listener)
	onScaleLost = (listener: () => void) => this.navigator.onScaleLost(listener)
	setScaleMode = (mode: ScaleMode) => this.navigator.setScaleMode(mode)
	setScaleOptions = (options: ScaleOptions) => this.navigator.setScaleOptions(options)
	scrollToTime = (time: number) => this.navigator.scrollToTime(time)
	goToDate = (time: number) => this.navigator.goToDate(time)
	showRange = (start: number | undefined) => this.navigator.showRange(start)
	fitContent = () => this.navigator.fitContent()
	scrollToLatest = () => this.navigator.scrollToLatest()
	zoom = (direction: 1 | -1) => this.navigator.zoom(direction)
	scrollBars = (direction: 1 | -1) => this.navigator.scrollBars(direction)
	setPrecision = (digits: number) => this.painter.setDigits(digits)
	setVolume = (visible: boolean) => this.painter.setVolume(visible)
	screenshot = (): HTMLCanvasElement => this.chart.takeScreenshot()

	dispose(): void {
		this.effects.dispose()
		this.countdown.dispose()
		this.overlays.dispose()
		this.panes.dispose()
		window.removeEventListener('pointerup', this.recheck)
		this.measuring.dispose()
		this.controller.dispose()
		this.indicators.clear()
	}
}
