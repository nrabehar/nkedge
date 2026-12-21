import {
	IconArrowBarToRight,
	IconArrowsMaximize,
	IconCamera,
	IconPlus,
	IconX,
} from '@tabler/icons-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { IChartApi } from 'lightweight-charts'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import type { ControllerEvents, ToolSpec, Anchors } from '../chart/drawing-controller'
import type { ChartObject } from '../chart/drawing-primitive'
import type { MagnetMode } from '../chart/magnet'
import type { IndicatorInput } from '../chart/indicator-group'
import { WorkbenchLayer } from '../chart/workbench-layer'
import { timeFormatOf } from '../chart/settings-options'
import type {
	ChartType,
	CrosshairSnapshot,
	PriceHover,
	CursorMode,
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
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import type { Spread } from '../hooks/use-spread'
import { downloadBlob } from '../engine/download'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { useWorkbenchCopy } from '../locales'
import { useChartSettings } from '../state/chart-settings-store'
import { crosshairStore } from '../state/crosshair-store'
import { cursorSync, useSharedCursor } from '../state/cursor-sync'

import { ChartLegend } from './chart-legend'
import { RangeBar } from './range-bar'
import { visibilityClass } from './visibility'

export type DrawingLayerProps = {
	objects: readonly ChartObject[]
	tracked: ReadonlyMap<string, { anchors: Anchors; locked: boolean }>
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
	onAlertAt?: (price: number) => void
	syncCursor: boolean
}

const createLayer = (chart: IChartApi) => new WorkbenchLayer(chart)

export const ChartView = ({
	bars,
	step,
	drawing,
	status,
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
	onAlertAt,
	syncCursor,
}: ChartViewProps) => {
	const {
		toolbar,
		status: copy,
		drawings: drawingCopy,
		chartSettings,
		legend,
	} = useWorkbenchCopy()
	const settings = useChartSettings()
	const marketStatus = useInstrumentDetails(instrumentId).data?.status
	const format = timeFormatOf(settings)
	const shownDigits = settings.symbol.precision ?? digits
	const container = useRef<HTMLDivElement>(null)
	const layer = useLightweightChart(container, createLayer)
	const [snapshot, setSnapshot] = useState<CrosshairSnapshot>()
	const [tops, setTops] = useState<number[]>([])
	const [zoomBox, setZoomBox] = useState<ZoomBox>()
	const [priceHover, setPriceHover] = useState<PriceHover>()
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
		layer.current?.onPriceHover(setPriceHover)
	}, [layer])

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

	const last = snapshot?.bar
	const previous = last ? bars.findIndex((bar) => bar.time === last.time) - 1 : -1
	const previousClose = previous >= 0 ? bars[previous]?.close : undefined
	const hoveredDayClose = settings.statusLine.lastDayChange
		? previousDayClose(bars, last?.time, settings.symbol.timezone)
		: undefined
	const message = !hasInstrument
		? copy.chooseInstrument
		: status === 'loading'
			? copy.loading
			: status === 'error'
				? copy.error
				: status === 'ready' && bars.length === 0
					? copy.empty
					: undefined

	return (
		<div className="group/chart flex min-h-0 flex-1 flex-col">
			<div className="relative min-h-0 flex-1">
				<div ref={container} className="absolute inset-0 overflow-hidden" />
				{drawing.overlay}
				{onAlertAt && priceHover && !drawing.toolName && (
					<button
						type="button"
						aria-label={legend.addAlertAt}
						title={legend.addAlertAt}
						onClick={() => onAlertAt(priceHover.price)}
						className="absolute z-20 flex size-5 cursor-pointer items-center justify-center rounded-full border border-muted-foreground/60 bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
						style={{ top: priceHover.y - 10, right: priceHover.axisWidth + 4 }}
					>
						<IconPlus className="size-3.5" />
					</button>
				)}
				{favorites}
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
							'absolute top-1 right-1 z-20',
							visibilityClass(settings.scales.currencyUnit),
						)}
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
					snapshot={snapshot}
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
				<div className="absolute bottom-9 left-16 z-10 flex gap-1">
					<span className={cn('flex gap-1', visibilityClass(settings.canvas.navigation))}>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="icon-sm"
									aria-label={toolbar.fit}
									onClick={() => {
										layer.current?.fitContent()
										if (!scaleOptions.auto)
											onScaleOptions({ ...scaleOptions, auto: true })
									}}
								>
									<IconArrowsMaximize />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{toolbar.fit}</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="icon-sm"
									aria-label={toolbar.screenshot}
									onClick={screenshot}
								>
									<IconCamera />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{toolbar.screenshot}</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="icon-sm"
									aria-label={toolbar.latest}
									onClick={() => layer.current?.scrollToLatest()}
								>
									<IconArrowBarToRight />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{toolbar.latest}</TooltipContent>
						</Tooltip>
					</span>
					{compare.map((line) => (
						<span
							key={line.id}
							className="flex h-7 items-center gap-1 rounded-md border bg-popover pr-0.5 pl-2 text-xs"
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
								<IconX />
							</Button>
						</span>
					))}
				</div>
				{message && (
					<div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/70 text-sm text-muted-foreground">
						<p>{message}</p>
						{hasInstrument && status === 'error' && (
							<Button variant="outline" size="sm" onClick={onRetry}>
								{copy.retry}
							</Button>
						)}
						{!hasInstrument && <p className="text-xs">{copy.chooseInstrumentHint}</p>}
					</div>
				)}
			</div>
			<RangeBar
				scale={scale}
				scaleOptions={scaleOptions}
				onScale={onScale}
				onScaleOptions={onScaleOptions}
				format={format}
				scaleButtons={settings.scales.scaleButtons}
				onGoto={(seconds) => layer.current?.goToDate(seconds)}
				onRange={(id) => {
					const latest = bars.at(-1)
					if (latest) layer.current?.showRange(rangeStart(id, latest.time))
				}}
			/>
		</div>
	)
}
