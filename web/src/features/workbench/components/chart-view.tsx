import { useEffect, useId, useRef, useState } from 'react'
import type { IChartApi } from 'lightweight-charts'

import { ApplicationRegion } from '@ui/application-region'

import type { IndicatorInput } from '../chart/indicator-group'
import { WorkbenchLayer } from '../chart/workbench-layer'
import { timeFormatOf } from '../chart/settings-options'
import type { ChartSpot, ChartType, ScaleMode } from '../chart/layer-types'
import type { ScaleOptions } from '../state/workbench-state'
import type { Bar } from '../engine/bar'
import type { CompareLine } from '../engine/compare'
import { rangeStart } from '../engine/ranges'
import { infoOf } from '../engine/resolutions'
import { formatCrosshairTime } from '../engine/time-format'
import { viewKey } from '../state/viewport-store'
import { useLightweightChart } from '@/shared/charts'
import type { BarsStatus } from '../hooks/use-bars'
import type { FeedState } from '../hooks/use-live-bars'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import type { Spread } from '../hooks/use-spread'
import { downloadBlob } from '../engine/download'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { workbenchCopy } from '../copy'
import { useChartSettings } from '../state/chart-settings-store'

import { ChartLegend } from './chart-legend'
import { ChartNavigation, LatestButton } from './chart-navigation'
import { CursorLens } from './cursor-lens'
import { ChartState } from './chart-state'
import { PriceHoverButton } from './price-hover-button'
import { RangeBar } from './range-bar'
import { PlacingHint, RefreshingBar, UnitBadge, ZoomBoxOverlay } from './chart-view/chart-overlays'
import { ChartMenu } from './chart-view/chart-menu'
import type { MenuPoint } from './chart-view/chart-menu'
import { chartReadout } from './chart-view/chart-readout'
import { chartStateOf } from './chart-view/chart-state-of'
import type { ChartTools } from './chart-view/chart-tools'
import { CompareChips } from './chart-view/compare-chips'
import type { DrawingLayerProps } from './chart-view/drawing-layer-props'
import { AlertLines } from './chart-view/alert-lines'
import type { AlertBook } from './chart-view/alert-lines'
import { MeasureOverlay } from './chart-view/measure-overlay'
import { useMeasure } from './chart-view/use-measure'
import { NewsStrip } from './chart-view/news-strip'
import { StoryCard } from './chart-view/story-card'
import { JournalLines } from './chart-view/journal-lines'
import type { JournalBook } from './chart-view/journal-lines'
import { TradeLines } from './chart-view/trade-lines'
import type { TradeBook } from './chart-view/trade-lines'
import { useChartKeyboard } from './chart-view/use-chart-keyboard'
import { useCursorSync } from './chart-view/use-cursor-sync'
import { pasteClip, useDrawingKeys } from './chart-view/use-drawing-keys'
import { useElementSize } from './chart-view/use-element-size'
import { useLayerAppearance } from './chart-view/use-layer-appearance'
import { useLayerData } from './chart-view/use-layer-data'
import { useLayerDrawing } from './chart-view/use-layer-drawing'
import { useLayerLevels } from './chart-view/use-layer-levels'
import { useLayerListeners } from './chart-view/use-layer-listeners'
import { useLayerScale } from './chart-view/use-layer-scale'

export type { DrawingLayerProps } from './chart-view/drawing-layer-props'

type ChartViewProps = {
	bars: readonly Bar[]
	step: number
	drawing: DrawingLayerProps
	status: BarsStatus
	feed: FeedState
	hasInstrument: boolean
	symbol: string | undefined
	instrumentId?: string | undefined
	instrumentType?: string | undefined
	description?: string | undefined
	source?: string | undefined
	spread?: Spread | undefined
	resolution: string
	digits: number
	chartType: ChartType
	volume: boolean
	compare: readonly CompareLine[]
	onRemoveCompare: (id: string) => void
	scale: ScaleMode
	scaleOptions: ScaleOptions
	onScale: (scale: ScaleMode) => void
	onScaleOptions: (options: ScaleOptions) => void
	focus: { time: number; nonce: number } | undefined
	follow: boolean
	banner?: React.ReactNode
	unit?: React.ReactNode
	favorites?: React.ReactNode
	onBarClick: (time: number) => void
	inputs: IndicatorInput[]
	reports: readonly InstanceReport[]
	loadingOlder: boolean
	onNeedOlder: () => void
	onToggle: (instanceId: string) => void
	onSettings: (instanceId: string) => void
	onIndicatorAlert?: ((instanceId: string) => void) | undefined
	onRemove: (instanceId: string) => void
	lockedIndicators: ReadonlySet<string>
	onRetry: () => void
	onChooseSymbol?: (() => void) | undefined
	onAlertAt?: (price: number) => void
	syncCursor: boolean
	tools?: ChartTools
	trades?: TradeBook | undefined
	journal?: JournalBook | undefined
	alerts?: AlertBook | undefined
	trend?: React.ReactNode
}

const createLayer = (chart: IChartApi) => new WorkbenchLayer(chart)

export const ChartView = ({
	bars,
	step,
	drawing,
	status,
	feed,
	hasInstrument,
	symbol,
	instrumentId,
	instrumentType,
	description,
	source,
	spread,
	resolution,
	digits,
	chartType,
	volume,
	compare,
	onRemoveCompare,
	scale,
	scaleOptions,
	onScale,
	onScaleOptions,
	focus,
	follow,
	banner,
	unit,
	favorites,
	onBarClick,
	inputs,
	reports,
	loadingOlder,
	onNeedOlder,
	onToggle,
	onSettings,
	onIndicatorAlert,
	onRemove,
	lockedIndicators,
	onRetry,
	onChooseSymbol,
	onAlertAt,
	syncCursor,
	tools,
	trades,
	journal,
	alerts,
	trend,
}: ChartViewProps) => {
	const keyboardCopy = workbenchCopy.keyboard
	const settings = useChartSettings()
	const marketStatus = useInstrumentDetails(instrumentId).data?.status
	const format = timeFormatOf(settings)
	const shownDigits = settings.symbol.precision ?? digits
	const timeframe = infoOf(resolution)?.label ?? resolution
	const viewport = symbol ? viewKey(symbol, resolution) : undefined
	const container = useRef<HTMLDivElement>(null)
	const frame = useRef<HTMLDivElement>(null)
	const hintId = useId()
	const layer = useLightweightChart(container, createLayer)
	const size = useElementSize(frame)
	const keyboard = useChartKeyboard(layer, {
		keyboardJump: settings.canvas.keyboardJump,
		replaying: banner !== undefined,
		nudging: drawing.selected !== undefined,
	})
	useCursorSync(layer, syncCursor)
	const { snapshot, tops, gutter, latestVisible, point, priceHover } = useLayerListeners(layer, {
		onNeedOlder,
		onBarClick,
	})
	useLayerAppearance(layer, { chartType, digits: shownDigits, settings, symbol, timeframe })
	useLayerLevels(layer, { bars, timezone: settings.symbol.timezone, spread })
	useLayerScale(layer, { scale, scaleOptions, onScaleOptions, viewport })
	useLayerData(layer, {
		bars,
		step,
		chartType,
		compare,
		volume,
		focus,
		follow,
		viewport,
	})
	const zoomBox = useLayerDrawing(layer, drawing)
	const measured = useMeasure(layer, viewport ?? '')
	useDrawingKeys(layer, drawing, tools, instrumentId)
	const [menu, setMenu] = useState<MenuPoint>()
	const [story, setStory] = useState<{ spot: ChartSpot; market: string | undefined }>()

	useEffect(() => {
		layer.current?.setIndicators(inputs)
	}, [layer, inputs])

	const screenshot = () => {
		layer.current?.screenshot().toBlob((blob) => {
			if (blob) downloadBlob(`${symbol ?? 'chart'}-${resolution}.png`, blob)
		})
	}

	const resetView = () => {
		layer.current?.fitContent()
		if (!scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: true })
	}

	const keyboardSpot = (): ChartSpot | undefined => {
		const bar = keyboard.keyboarding ? snapshot?.bar : undefined
		const x = bar && layer.current?.xOf(bar.time)
		const index = bar ? bars.findIndex((item) => item.time === bar.time) : -1
		return bar && x !== undefined
			? {
					x,
					y: size.height / 2,
					index,
					time: bar.time,
					price: bar.close,
					drawing: undefined,
				}
			: undefined
	}

	const openMenu = (event: React.MouseEvent) => {
		if (!tools || !(event.target instanceof Element)) return
		const onChart =
			event.target === frame.current || container.current?.contains(event.target) === true
		if (!onChart) return
		event.preventDefault()
		const { nativeEvent } = event
		if (nativeEvent instanceof PointerEvent && nativeEvent.pointerType === 'touch') return
		const spot = keyboardSpot() ?? layer.current?.spotAt(nativeEvent)
		if (!spot) return
		setMenu({ spot, onBar: bars[spot.index]?.time === spot.time })
	}

	const readout = chartReadout({
		bars,
		snapshot,
		settings,
		format,
		step,
		digits: shownDigits,
		volume,
		keyboarding: keyboard.keyboarding,
	})
	const lens = settings.canvas.cursorReadout
	const state = chartStateOf(hasInstrument, status, bars.length)
	const refreshing = hasInstrument && status === 'loading' && bars.length > 0

	return (
		<div className="group/chart flex min-h-0 flex-1 flex-col">
			<ApplicationRegion
				ref={frame}
				aria-roledescription={keyboardCopy.role}
				aria-label={keyboardCopy.label(symbol ?? '', timeframe)}
				aria-describedby={hintId}
				onKeyDown={keyboard.onKeyDown}
				onPointerMove={keyboard.onPointerMove}
				onBlur={keyboard.onBlur}
				onContextMenu={openMenu}
				className="relative min-h-0 flex-1 outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-40 focus-visible:after:border-2 focus-visible:after:border-ring/70"
			>
				<p id={hintId} className="sr-only">
					{keyboardCopy.hint}
				</p>
				<p aria-live="polite" aria-atomic className="sr-only">
					{readout.announcement}
				</p>
				<div ref={container} className="absolute inset-0 overflow-hidden" />
				{lens && (
					<CursorLens
						point={point}
						reach={settings.canvas.lensReach}
						snapshot={snapshot}
						reports={reports}
						previousClose={readout.hoveredPrevious}
						digits={shownDigits}
						showVolume={volume}
						timeText={readout.timeText}
						size={size}
					/>
				)}
				{drawing.overlay}
				{onAlertAt && !drawing.toolName && (
					<PriceHoverButton
						store={priceHover}
						label={workbenchCopy.legend.addAlertAt}
						onAdd={onAlertAt}
					/>
				)}
				{favorites}
				<ZoomBoxOverlay box={zoomBox} />
				<MeasureOverlay box={measured} bars={bars} step={step} digits={shownDigits} />
				{alerts && alerts.alerts.length > 0 && (
					<AlertLines layer={layer} book={alerts} digits={shownDigits} gutter={gutter} />
				)}
				{journal && (
					<JournalLines
						layer={layer}
						book={journal}
						digits={shownDigits}
						gutter={gutter}
					/>
				)}
				{trades && (
					<TradeLines layer={layer} book={trades} digits={shownDigits} gutter={gutter} />
				)}
				{tools?.news && bars.length > 0 && (
					<NewsStrip
						layer={layer}
						news={tools.news}
						bars={bars}
						step={step}
						gutter={gutter}
						width={size.width}
						format={format}
					/>
				)}
				{story && story.market === viewport && (
					<StoryCard
						spot={story.spot}
						bars={bars}
						step={step}
						news={tools?.news}
						timeText={formatCrosshairTime(story.spot.time, format, step < 60)}
						width={size.width}
						gutter={gutter}
						onClose={() => setStory(undefined)}
					/>
				)}
				{tools && (
					<ChartMenu
						point={menu}
						tools={tools}
						digits={shownDigits}
						timeText={
							menu ? formatCrosshairTime(menu.spot.time, format, step < 60) : ''
						}
						onClose={() => setMenu(undefined)}
						onAlert={onAlertAt}
						onStory={(spot) => setStory({ spot, market: viewport })}
						onPaste={(spot) => pasteClip(layer.current, tools, instrumentId, spot)}
						onRemoveDrawing={drawing.events.remove}
						onReset={resetView}
					/>
				)}
				{banner}
				<UnitBadge
					unit={unit}
					width={gutter.right}
					visibility={settings.scales.currencyUnit}
				/>
				<PlacingHint toolName={drawing.toolName} />
				<ChartLegend
					symbol={symbol}
					description={description}
					source={source}
					spread={spread}
					resolution={resolution}
					digits={shownDigits}
					snapshot={readout.legendSnapshot}
					previousClose={readout.previousClose}
					showVolume={volume}
					reports={reports}
					tops={tops}
					loadingOlder={loadingOlder}
					status={settings.statusLine}
					instrumentType={instrumentType}
					marketStatus={marketStatus}
					dayClose={readout.dayClose}
					onToggle={onToggle}
					onSettings={onSettings}
					onAlert={onIndicatorAlert}
					onRemove={onRemove}
					locked={lockedIndicators}
				/>
				<ChartNavigation
					gutter={gutter}
					visibility={settings.canvas.navigation}
					onZoom={(direction) => layer.current?.zoom(direction)}
					onScroll={(direction) => layer.current?.scrollBars(direction)}
					onReset={resetView}
					onScreenshot={screenshot}
				/>
				<LatestButton
					gutter={gutter}
					shown={!latestVisible && bars.length > 0}
					onClick={() => layer.current?.scrollToLatest()}
				/>
				<CompareChips compare={compare} bottom={gutter.bottom} onRemove={onRemoveCompare} />
				<RefreshingBar shown={refreshing} />
				{state && (
					<ChartState kind={state} onRetry={onRetry} onChooseSymbol={onChooseSymbol} />
				)}
			</ApplicationRegion>
			<RangeBar
				scale={scale}
				scaleOptions={scaleOptions}
				onScale={onScale}
				onScaleOptions={onScaleOptions}
				format={format}
				scaleButtons={settings.scales.scaleButtons}
				ranges={settings.interface.ranges}
				trend={trend}
				feed={settings.interface.feedStatus && !tools?.replaying ? feed : undefined}
				onGoto={(seconds) => layer.current?.goToDate(seconds)}
				onRange={(id) => {
					const latest = bars.at(-1)
					if (latest) layer.current?.showRange(rangeStart(id, latest.time))
				}}
			/>
		</div>
	)
}
