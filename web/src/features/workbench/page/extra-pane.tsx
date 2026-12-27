import { IconArrowsExchange } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { ChartView } from '../components/chart-view'
import { SymbolSearchDialog } from '../components/symbol-search-dialog'
import { priceDigits } from '../engine/format'
import { infoOf, presetInfos, secondsOf } from '../engine/resolutions'
import { reshape } from '../engine/synthetic-bars'
import { useBars } from '../hooks/use-bars'
import { useInstrument } from '../hooks/use-instruments'
import { workbenchCopy } from '../copy'
import {
	effectivePane,
	promotePane,
	setPaneChartType,
	setPaneResolution,
	setPaneSymbol,
} from '../state/layout-state'
import { toggleWatch } from '../state/watch-state'
import { CHART_TYPES } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'
import { drawnObjects, toWatchItem } from './helpers'
import { usePaneScripts } from './use-pane-scripts'
import { workbenchStore } from '../state/workbench-store'

import type { DrawingLayerProps } from '../components/chart-view'
import { useChartSettings } from '../state/chart-settings-store'

const update = workbenchStore.update

const NO_EVENTS: DrawingLayerProps['events'] = {
	draft: () => undefined,
	create: () => undefined,
	change: () => undefined,
	select: () => undefined,
	open: () => undefined,
	remove: () => undefined,
	finish: () => undefined,
	zoomed: () => undefined,
}

const NO_TRACKED: DrawingLayerProps['tracked'] = new Map()
const NO_LOCKS: ReadonlySet<string> = new Set()
const NO_ARRAY: never[] = []
const noop = () => undefined

type Props = {
	state: WorkbenchState
	index: number
}

export const ExtraPane = ({ state, index }: Props) => {
	const { layout: copy, chartTypes } = workbenchCopy
	const pane = effectivePane(state, index)
	const [searching, setSearching] = useState(false)
	const watched = useMemo(
		() => new Set(state.watchlist.map((item) => item.id)),
		[state.watchlist],
	)
	const instrument = useInstrument(pane.instrumentId)
	const {
		bars: raw,
		status,
		feed,
		loadingOlder,
		loadOlder,
		reload,
	} = useBars({
		instrument: pane.instrumentId,
		resolution: pane.resolution,
		price: state.price,
	})
	const step = secondsOf(pane.resolution)
	const { atrLength, lineBreakDepth, reversalBoxes, kagiMultiple } = useChartSettings().symbol
	const bars = useMemo(
		() =>
			reshape(raw, pane.chartType, step, {
				atrLength,
				lineBreakDepth,
				reversalBoxes,
				kagiMultiple,
			}),
		[raw, pane.chartType, step, atrLength, lineBreakDepth, reversalBoxes, kagiMultiple],
	)
	const { inputs, drawings } = usePaneScripts(state, pane, bars, instrument.data?.symbol)
	const objects = useMemo(() => drawnObjects(drawings), [drawings])
	const drawing = useMemo<DrawingLayerProps>(
		() => ({
			objects,
			tracked: NO_TRACKED,
			tool: undefined,
			toolName: undefined,
			magnet: 'off',
			snapIndicators: false,
			stay: false,
			zoom: false,
			cursor: state.cursor,
			selected: undefined,
			events: NO_EVENTS,
			overlay: null,
		}),
		[state.cursor, objects],
	)
	const number = index + 2
	const resolutionLabel = infoOf(pane.resolution)?.label

	return (
		<div className="flex min-h-0 min-w-0 flex-col border-l border-t first:border-l-0">
			<div className="flex h-8 shrink-0 items-center gap-1 border-b px-2 text-xs">
				<Button
					variant="ghost"
					size="xs"
					aria-label={copy.paneSymbol(number)}
					onClick={() => setSearching(true)}
				>
					{instrument.data?.symbol ?? '—'}
				</Button>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="xs" aria-label={copy.paneInterval(number)}>
							{resolutionLabel}
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent>
						<DropdownMenuRadioGroup
							value={pane.resolution}
							onValueChange={(code) => {
								const next = presetInfos().find((item) => item.code === code)
								if (next)
									update((current) =>
										setPaneResolution(current, index, next.code),
									)
							}}
						>
							{presetInfos()
								.filter((item) => item.available)
								.map((item) => (
									<DropdownMenuRadioItem key={item.code} value={item.code}>
										{item.label}
									</DropdownMenuRadioItem>
								))}
						</DropdownMenuRadioGroup>
					</DropdownMenuContent>
				</DropdownMenu>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="xs" aria-label={copy.paneType(number)}>
							{chartTypes[pane.chartType]}
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent>
						<DropdownMenuRadioGroup
							value={pane.chartType}
							onValueChange={(type) => {
								const next = CHART_TYPES.find((item) => item === type)
								if (next)
									update((current) => setPaneChartType(current, index, next))
							}}
						>
							{CHART_TYPES.map((type) => (
								<DropdownMenuRadioItem key={type} value={type}>
									{chartTypes[type]}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
					</DropdownMenuContent>
				</DropdownMenu>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="ghost"
							size="icon-xs"
							aria-label={copy.promote(number)}
							className="ml-auto text-muted-foreground"
							onClick={() => update((current) => promotePane(current, index))}
						>
							<IconArrowsExchange />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{copy.promoteHint}</TooltipContent>
				</Tooltip>
			</div>
			<ChartView
				bars={bars}
				compare={NO_ARRAY}
				onRemoveCompare={noop}
				step={step}
				drawing={drawing}
				status={status}
				feed={feed}
				hasInstrument={pane.instrumentId !== undefined}
				onChooseSymbol={() => setSearching(true)}
				symbol={instrument.data?.symbol}
				instrumentId={pane.instrumentId}
				instrumentType={instrument.data?.type}
				description={instrument.data?.name}
				source={instrument.data?.source}
				resolution={pane.resolution}
				digits={priceDigits(bars.at(-1)?.close)}
				chartType={pane.chartType}
				volume={state.volume}
				markers={NO_ARRAY}
				scale={state.scale}
				scaleOptions={state.scaleOptions}
				onScale={noop}
				onScaleOptions={noop}
				focus={undefined}
				follow={false}
				onBarClick={noop}
				inputs={inputs}
				reports={NO_ARRAY}
				loadingOlder={loadingOlder}
				onNeedOlder={loadOlder}
				onRetry={reload}
				onToggle={noop}
				onSettings={noop}
				onRemove={noop}
				lockedIndicators={NO_LOCKS}
				syncCursor={state.sync.cursor}
			/>
			<SymbolSearchDialog
				open={searching}
				onOpenChange={setSearching}
				watched={watched}
				onSelect={(item) => {
					update((current) => setPaneSymbol(current, index, item.id))
					setSearching(false)
				}}
				onToggleWatch={(item) =>
					update((current) => toggleWatch(current, toWatchItem(item)))
				}
			/>
		</div>
	)
}
