import { NkClose } from '@/shared/icons'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { IChartApi } from 'lightweight-charts'

import { cn } from '$/cn'
import { ApplicationRegion } from '@ui/application-region'
import { Button } from '@ui/button'

import type { ControllerEvents, ToolSpec, TrackedDrawing } from '../chart/drawing-controller'
import type { ChartObject } from '../chart/drawing-primitive'
import type { MagnetMode } from '../chart/magnet'
import type { IndicatorInput } from '../chart/indicator-group'
import { WorkbenchLayer } from '../chart/workbench-layer'
import { timeFormatOf } from '../chart/settings-options'
import { formatCrosshairTime } from '../engine/time-format'
import { describeBar } from '../engine/describe-bar'
import type {
	ChartType,
	CrosshairSnapshot,
	CursorMode,
	CursorPoint,
	Gutter,
	PriceLevel,
	PriceMarker,
	ScaleMode,
} from '../chart/layer-types'
import type { ZoomBox } from '../chart/drawing-controller'
import type { ScaleOptions } from '../state/workbench-state'
import type { Bar } from '../engine/bar'
import type { CompareLine } from '../engine/compare'
import { previousDayClose } from '../engine/day-change'
import { rangeStart } from '../engine/ranges'
import { infoOf } from '../engine/resolutions'
import { viewKey, viewportStore } from '../state/viewport-store'
import type { TimeAxis } from '../drawings/time-axis'
import { useLightweightChart } from '@/shared/charts'
import type { BarsStatus } from '../hooks/use-bars'
import type { FeedState } from '../hooks/use-live-bars'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import type { Spread } from '../hooks/use-spread'
import { downloadBlob } from '../engine/download'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { workbenchCopy } from '../copy'
import { useChartSettings } from '../state/chart-settings-store'
import { createPriceHoverStore } from '../state/price-hover-store'
import { crosshairStore } from '../state/crosshair-store'
import { cursorSync, useSharedCursor } from '../state/cursor-sync'

import { ChartLegend } from './chart-legend'
import { ChartNavigation, LatestButton } from './chart-navigation'
import { CursorLens } from './cursor-lens'
import { ChartState } from './chart-state'
import type { ChartStateKind } from './chart-state'
import { PriceHoverButton } from './price-hover-button'
import { RangeBar } from './range-bar'
import { HistoryNavigator } from './history-navigator'
import type { LogicalRange } from '../chart/view-range'
import { visibilityClass } from './visibility'

export type DrawingLayerProps = {
	objects: readonly ChartObject[]
	tracked: ReadonlyMap<string, TrackedDrawing>
	tool: ToolSpec | undefined
	toolName: string | undefined
	magnet: MagnetMode
	snapIndicators: boolean
	stay: boolean
	zoom: boolean
	cursor: CursorMode
	selected: string | undefined
	events: ControllerEvents
	overlay: React.ReactNode
}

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
	markers: readonly PriceMarker[]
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
	dock?: React.ReactNode
	onBarClick: (time: number) => void
	inputs: IndicatorInput[]
	reports: readonly InstanceReport[]
	loadingOlder: boolean
	onNeedOlder: () => void
	onToggle: (instanceId: string) => void
	onSettings: (instanceId: string) => void
	onRemove: (instanceId: string) => void
	lockedIndicators: ReadonlySet<string>
	onRetry: () => void
	onChooseSymbol?: (() => void) | undefined
	onAlertAt?: (price: number) => void
	syncCursor: boolean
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
	markers,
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
	dock,
	onBarClick,
	inputs,
	reports,
	loadingOlder,
	onNeedOlder,
	onToggle,
	onSettings,
	onRemove,
	lockedIndicators,
	onRetry,
	onChooseSymbol,
	onAlertAt,
	syncCursor,
}: ChartViewProps) => {
	const { toolbar, drawings: drawingCopy, chartSettings, legend } = workbenchCopy
	const settings = useChartSettings()
	const marketStatus = useInstrumentDetails(instrumentId).data?.status
	const format = timeFormatOf(settings)
	const shownDigits = settings.symbol.precision ?? digits
	const container = useRef<HTMLDivElement>(null)
	const layer = useLightweightChart(container, createLayer)
	const [snapshot, setSnapshot] = useState<CrosshairSnapshot>()
	const [tops, setTops] = useState<number[]>([])
	const [zoomBox, setZoomBox] = useState<ZoomBox>()
	const [gutter, setGutter] = useState<Gutter>({ right: 0, bottom: 0 })
	const [latestVisible, setLatestVisible] = useState(true)
	const [point, setPoint] = useState<CursorPoint>()
	const [size, setSize] = useState({ width: 0, height: 0 })
	const [keyboarding, setKeyboarding] = useState(false)
	const [visible, setVisible] = useState<LogicalRange | undefined>(undefined)
	const frame = useRef<HTMLDivElement>(null)
	const hintId = useId()
	const keyboardCopy = workbenchCopy.keyboard

	useEffect(() => {
		const element = frame.current
		if (!element) return undefined
		const observer = new ResizeObserver(() =>
			setSize({ width: element.clientWidth, height: element.clientHeight }),
		)
		observer.observe(element)
		return () => observer.disconnect()
	}, [])

	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey)
			return
		const jump = event.shiftKey ? settings.canvas.keyboardJump : 1
		const replaying = banner !== undefined
		const actions: Record<string, (() => void) | undefined> = {
			ArrowLeft: replaying ? undefined : () => layer.current?.moveCursor(-jump),
			ArrowRight: replaying ? undefined : () => layer.current?.moveCursor(jump),
			Home: () => layer.current?.moveCursor('first'),
			End: () => layer.current?.moveCursor('last'),
			'+': () => layer.current?.zoom(1),
			'=': () => layer.current?.zoom(1),
			'-': () => layer.current?.zoom(-1),
			Escape: () => layer.current?.clearCursor(),
		}
		const action = actions[event.key]
		if (!action) return
		event.preventDefault()
		event.stopPropagation()
		setKeyboarding(event.key !== 'Escape')
		action()
	}
	const priceHover = useMemo(() => createPriceHoverStore(), [])
	const needOlder = useRef(onNeedOlder)
	const cursorId = useId()
	const shared = useSharedCursor()
	const syncing = useRef(syncCursor)

	useEffect(() => {
		syncing.current = syncCursor
	}, [syncCursor])

	useEffect(() => {
		layer.current?.onHover((time) => {
			if (syncing.current) cursorSync.set(cursorId, time)
		})
	}, [layer, cursorId])

	useEffect(() => {
		if (!syncCursor || shared.source === cursorId) return
		layer.current?.setSyncCrosshair(shared.time)
	}, [layer, syncCursor, shared, cursorId])

	useEffect(() => {
		needOlder.current = onNeedOlder
	}, [onNeedOlder])

	useEffect(() => {
		layer.current?.onNeedOlder(() => needOlder.current())
		layer.current?.onCrosshair((next) => {
			setSnapshot(next)
			crosshairStore.set(next)
		})
		layer.current?.onLayout(setTops)
		layer.current?.onGutter(setGutter)
		layer.current?.onLatestVisible(setLatestVisible)
		layer.current?.onPointer(setPoint)
		layer.current?.onRange(setVisible)
	}, [layer])

	useEffect(() => {
		layer.current?.setChartType(chartType)
	}, [layer, chartType])

	useEffect(() => {
		layer.current?.setPrecision(shownDigits)
	}, [layer, shownDigits])

	useEffect(() => {
		layer.current?.setSettings(settings)
	}, [layer, settings])

	const timeframe = infoOf(resolution)?.label ?? resolution
	const watermark =
		symbol === undefined
			? undefined
			: settings.canvas.watermark === 'symbolInterval'
				? `${symbol}, ${timeframe}`
				: symbol

	useEffect(() => {
		layer.current?.setWatermark(watermark)
	}, [layer, watermark])

	const dayClose = useMemo(
		() => previousDayClose(bars, undefined, settings.symbol.timezone),
		[bars, settings.symbol.timezone],
	)
	const bid = spread?.sell
	const ask = spread?.buy

	useEffect(() => {
		const levels: PriceLevel[] = []
		if (dayClose !== undefined) {
			levels.push({
				kind: 'prevClose',
				price: dayClose,
				title: chartSettings.levels.prevClose,
			})
		}
		if (bid !== undefined)
			levels.push({ kind: 'bid', price: bid, title: chartSettings.levels.bid })
		if (ask !== undefined)
			levels.push({ kind: 'ask', price: ask, title: chartSettings.levels.ask })
		layer.current?.setLevels(levels, {
			high: chartSettings.levels.high,
			low: chartSettings.levels.low,
		})
	}, [layer, dayClose, bid, ask, chartSettings])

	const barClick = useRef(onBarClick)

	useEffect(() => {
		barClick.current = onBarClick
	}, [onBarClick])

	useEffect(() => {
		layer.current?.onClick((time) => {
			if (time !== undefined) barClick.current(time)
		})
	}, [layer])

	useEffect(() => {
		layer.current?.setScaleMode(scale)
	}, [layer, scale])

	useEffect(() => {
		layer.current?.setScaleOptions(scaleOptions)
	}, [layer, scaleOptions])

	useEffect(() => {
		layer.current?.onPriceHover(priceHover.set)
	}, [layer, priceHover])

	const viewport = symbol ? viewKey(symbol, resolution) : undefined
	const scaleRef = useRef(scaleOptions)
	useEffect(() => {
		scaleRef.current = scaleOptions
	}, [scaleOptions])

	useEffect(() => {
		if (viewport && !scaleRef.current.auto) onScaleOptions({ ...scaleRef.current, auto: true })
	}, [viewport, onScaleOptions])

	useEffect(() => {
		layer.current?.onScaleLost(() => {
			if (!scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: true })
		})
	}, [layer, scaleOptions, onScaleOptions])

	useEffect(() => {
		layer.current?.onPricePan(() => {
			if (scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: false })
		})
	}, [layer, scaleOptions, onScaleOptions])

	useEffect(() => {
		if (focus) layer.current?.scrollToTime(focus.time)
	}, [layer, focus])

	const followedBar = follow ? bars.at(-1)?.time : undefined
	useEffect(() => {
		if (followedBar !== undefined) layer.current?.scrollToLatest()
	}, [layer, followedBar])

	const screenshot = () => {
		const canvas = layer.current?.screenshot()
		canvas?.toBlob((blob) => {
			if (blob) downloadBlob(`${symbol ?? 'chart'}-${resolution}.png`, blob)
		})
	}

	useEffect(() => {
		layer.current?.setCompare(compare)
	}, [layer, compare])

	useEffect(() => {
		layer.current?.setPriceMarkers(markers)
	}, [layer, markers])

	useEffect(() => {
		layer.current?.setVolume(volume)
	}, [layer, volume])

	useEffect(() => {
		const axis: TimeAxis = { times: bars.map((bar) => bar.time), step }
		layer.current?.setAxis(axis)
	}, [layer, bars, step])

	const shownType = useRef(chartType)

	useEffect(() => {
		layer.current?.setBars([...bars])
		if (shownType.current !== chartType) {
			shownType.current = chartType
			layer.current?.fitContent()
		}
	}, [layer, bars, chartType])

	useEffect(() => {
		layer.current?.onViewport((key, view) => viewportStore.save(key, view))
	}, [layer])

	useEffect(() => {
		layer.current?.setViewport(viewport, viewport ? viewportStore.get(viewport) : undefined)
	}, [layer, viewport])

	const { events, objects, tracked, tool, magnet, snapIndicators, stay, zoom, cursor, selected } =
		drawing
	const latestEvents = useRef(events)

	useEffect(() => {
		latestEvents.current = events
	}, [events])

	useEffect(() => {
		layer.current?.onDrawing({
			draft: (draft) => latestEvents.current.draft(draft),
			create: (scriptId, anchors) => latestEvents.current.create(scriptId, anchors),
			change: (id, anchors) => latestEvents.current.change(id, anchors),
			select: (id) => latestEvents.current.select(id),
			open: (id) => latestEvents.current.open(id),
			remove: (id) => latestEvents.current.remove(id),
			finish: () => latestEvents.current.finish(),
			zoomed: () => latestEvents.current.zoomed(),
		})
	}, [layer])

	useEffect(() => {
		layer.current?.setObjects(objects, tracked)
	}, [layer, objects, tracked])

	useEffect(() => {
		layer.current?.setTool(tool)
	}, [layer, tool])

	useEffect(() => {
		layer.current?.setMagnet(magnet)
	}, [layer, magnet])

	useEffect(() => {
		layer.current?.setSnapIndicators(snapIndicators)
	}, [layer, snapIndicators])

	useEffect(() => {
		layer.current?.setStay(stay)
	}, [layer, stay])

	useEffect(() => {
		layer.current?.setZoom(zoom)
	}, [layer, zoom])

	useEffect(() => {
		layer.current?.setCursor(cursor)
	}, [layer, cursor])

	useEffect(() => {
		layer.current?.onZoomBox(setZoomBox)
	}, [layer])

	useEffect(() => {
		layer.current?.setSelected(selected)
	}, [layer, selected])

	useEffect(() => {
		layer.current?.setIndicators(inputs)
	}, [layer, inputs])

	const hovered = snapshot?.bar
	const hoveredIndex = hovered ? bars.findIndex((bar) => bar.time === hovered.time) : -1
	const hoveredPrevious = hoveredIndex > 0 ? bars[hoveredIndex - 1]?.close : undefined
	const lens = settings.canvas.cursorReadout
	const legendSnapshot = lens && snapshot ? { ...snapshot, bar: bars.at(-1) } : snapshot
	const last = legendSnapshot?.bar
	const previous = last ? bars.findIndex((bar) => bar.time === last.time) - 1 : -1
	const previousClose = previous >= 0 ? bars[previous]?.close : undefined
	const hoveredDayClose = settings.statusLine.lastDayChange
		? previousDayClose(bars, last?.time, settings.symbol.timezone)
		: undefined
	const hoverTimeText =
		snapshot?.time === undefined
			? undefined
			: formatCrosshairTime(snapshot.time, format, step < 60)
	const announcement =
		keyboarding && hovered && hoverTimeText
			? describeBar(hoverTimeText, hovered, hoveredPrevious, shownDigits, volume)
			: ''
	const state: ChartStateKind | undefined = !hasInstrument
		? 'choose'
		: status === 'loading' && bars.length === 0
			? 'loading'
			: status === 'error'
				? 'error'
				: status === 'ready' && bars.length === 0
					? 'empty'
					: undefined
	const refreshing = hasInstrument && status === 'loading' && bars.length > 0

	return (
		<div className="group/chart flex min-h-0 flex-1 flex-col">
			<ApplicationRegion
				ref={frame}
				aria-roledescription={keyboardCopy.role}
				aria-label={keyboardCopy.label(symbol ?? '', timeframe)}
				aria-describedby={hintId}
				onKeyDown={onKeyDown}
				onPointerMove={() => setKeyboarding(false)}
				onBlur={() => {
					if (keyboarding) layer.current?.clearCursor()
					setKeyboarding(false)
				}}
				className="relative min-h-0 flex-1 outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-40 focus-visible:after:border-2 focus-visible:after:border-ring/70"
			>
				<p id={hintId} className="sr-only">
					{keyboardCopy.hint}
				</p>
				<p aria-live="polite" aria-atomic className="sr-only">
					{announcement}
				</p>
				<div ref={container} className="absolute inset-0 overflow-hidden" />
				{lens && (
					<CursorLens
						point={point}
						reach={settings.canvas.lensReach}
						snapshot={snapshot}
						reports={reports}
						previousClose={hoveredPrevious}
						digits={shownDigits}
						showVolume={volume}
						timeText={hoverTimeText}
						size={size}
					/>
				)}
				{drawing.overlay}
				{onAlertAt && !drawing.toolName && (
					<PriceHoverButton
						store={priceHover}
						label={legend.addAlertAt}
						onAdd={onAlertAt}
					/>
				)}
				{favorites}
				{!state && dock}
				{zoomBox && (
					<div
						aria-hidden
						className="pointer-events-none absolute z-20 border border-primary bg-primary/10"
						style={zoomBox}
					/>
				)}
				{banner}
				{unit && (
					<div
						className={cn(
							'absolute top-0 right-0 z-20 flex h-8 items-center justify-center bg-background',
							visibilityClass(settings.scales.currencyUnit),
						)}
						style={{ width: gutter.right || undefined }}
					>
						{unit}
					</div>
				)}
				{drawing.toolName && (
					<div className="pointer-events-none absolute top-2 left-1/2 z-20 -translate-x-1/2 rounded-md border bg-popover px-3 py-1 text-xs text-popover-foreground shadow-md">
						{drawingCopy.placing(drawing.toolName)}
					</div>
				)}
				<ChartLegend
					symbol={symbol}
					description={description}
					source={source}
					spread={spread}
					resolution={resolution}
					digits={shownDigits}
					snapshot={legendSnapshot}
					previousClose={previousClose}
					showVolume={volume}
					reports={reports}
					tops={tops}
					loadingOlder={loadingOlder}
					status={settings.statusLine}
					instrumentType={instrumentType}
					marketStatus={marketStatus}
					dayClose={hoveredDayClose}
					onToggle={onToggle}
					onSettings={onSettings}
					onRemove={onRemove}
					locked={lockedIndicators}
				/>
				<ChartNavigation
					gutter={gutter}
					visibility={settings.canvas.navigation}
					onZoom={(direction) => layer.current?.zoom(direction)}
					onScroll={(direction) => layer.current?.scrollBars(direction)}
					onReset={() => {
						layer.current?.fitContent()
						if (!scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: true })
					}}
					onScreenshot={screenshot}
				/>
				<LatestButton
					gutter={gutter}
					shown={!latestVisible && bars.length > 0}
					onClick={() => layer.current?.scrollToLatest()}
				/>
				{compare.length > 0 && (
					<div
						className="absolute left-2 z-10 flex flex-wrap gap-1"
						style={{ bottom: gutter.bottom + 10 }}
					>
						{compare.map((line) => (
							<span
								key={line.id}
								className="flex h-7 items-center gap-1.5 rounded-md border bg-popover pr-0.5 pl-2 text-xs font-medium"
							>
								<span
									aria-hidden
									className="size-2 rounded-full"
									style={{ backgroundColor: line.color }}
								/>
								{line.symbol}
								<Button
									variant="ghost"
									size="icon-xs"
									aria-label={toolbar.removeCompare(line.symbol)}
									onClick={() => onRemoveCompare(line.id)}
								>
									<NkClose />
								</Button>
							</span>
						))}
					</div>
				)}
				{refreshing && (
					<div
						aria-hidden
						className="pointer-events-none absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden"
					>
						<div className="route-pending-bar h-full w-1/3 bg-ring" />
					</div>
				)}
				{state && (
					<ChartState kind={state} onRetry={onRetry} onChooseSymbol={onChooseSymbol} />
				)}
			</ApplicationRegion>
			{settings.canvas.navigator && !state && (
				<HistoryNavigator
					bars={bars}
					range={visible}
					timeText={(seconds) => formatCrosshairTime(seconds, format, step < 60)}
					onRange={(next) => layer.current?.setRange(next)}
				/>
			)}
			<RangeBar
				scale={scale}
				scaleOptions={scaleOptions}
				onScale={onScale}
				onScaleOptions={onScaleOptions}
				format={format}
				scaleButtons={settings.scales.scaleButtons}
				ranges={settings.interface.ranges}
				feed={settings.interface.feedStatus ? feed : undefined}
				onGoto={(seconds) => layer.current?.goToDate(seconds)}
				onRange={(id) => {
					const latest = bars.at(-1)
					if (latest) layer.current?.showRange(rangeStart(id, latest.time))
				}}
			/>
		</div>
	)
}
