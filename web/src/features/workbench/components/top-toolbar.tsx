import {
	NkAlert,
	NkChartArea,
	NkChartBars,
	NkChartBaseline,
	NkChartCandles,
	NkChartColumns,
	NkChartHeikin,
	NkChartHighLow,
	NkChartHollow,
	NkChartKagi,
	NkChartLine,
	NkChartLinebreak,
	NkChartMarkers,
	NkChartPointFigure,
	NkChartRange,
	NkChartRenko,
	NkChartStepLine,
	NkCirclePlus,
	NkDownload,
	NkFullscreen,
	NkIndicators,
	NkKeyboard,
	NkRedo,
	NkSettings,
	NkSkipBack,
	NkUndo,
} from '@/shared/icons'
import type { NkIcon } from '@/shared/icons'
import { Fragment } from 'react'
import { Link } from '@tanstack/react-router'

import { ThemeMenu } from '@/shared/theme/theme-menu'
import { NotificationBell } from '#/notifications'
import { SaveState } from '@/shared/workspace'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Logo } from '@ui/logo'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { PRICE_SIDES } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { ResolutionCode } from '../engine/resolutions'
import { IntervalPicker } from './interval-picker'
import { workbenchCopy } from '../copy'
import { useHistoryFlags } from '../state/workbench-store'
import { CHART_GROUPS } from '../engine/chart-groups'
import { CHART_TYPES } from '../state/workbench-state'
import type { ChartKind } from '../state/workbench-state'

type TopToolbarProps = {
	readout: React.ReactNode
	resolution: ResolutionCode
	chartType: ChartKind
	price: PriceSide
	volume: boolean
	replayActive: boolean
	onCompare: () => void
	onUndo: () => void
	onRedo: () => void
	onResolution: (code: ResolutionCode) => void
	onChartType: (type: ChartKind) => void
	onPrice: (price: PriceSide) => void
	onVolume: () => void
	onIndicators: () => void
	onAlert: () => void
	onReplay: () => void
	onExport: () => void
	onShortcuts: () => void
	onChartSettings: () => void
	templates: React.ReactNode
	layout: React.ReactNode
}

const CHART_ICONS: Record<ChartKind, NkIcon> = {
	candles: NkChartCandles,
	hollow: NkChartHollow,
	bars: NkChartBars,
	heikin: NkChartHeikin,
	renko: NkChartRenko,
	linebreak: NkChartLinebreak,
	range: NkChartRange,
	kagi: NkChartKagi,
	pointfigure: NkChartPointFigure,
	line: NkChartLine,
	markers: NkChartMarkers,
	stepline: NkChartStepLine,
	area: NkChartArea,
	baseline: NkChartBaseline,
	columns: NkChartColumns,
	highlow: NkChartHighLow,
}

const isChartKind = (value: string): value is ChartKind =>
	CHART_TYPES.some((type) => type === value)
const isPrice = (value: string): value is PriceSide => PRICE_SIDES.some((side) => side === value)

const toggleFullscreen = () => {
	if (document.fullscreenElement) void document.exitFullscreen()
	else void document.documentElement.requestFullscreen()
}

const Group = ({ children }: { children: React.ReactNode }) => (
	<div className="flex shrink-0 items-center gap-0.5">{children}</div>
)

const ACTION = 'gap-2 text-muted-foreground hover:text-foreground'
const LABEL = 'max-[1720px]:sr-only'

export const TopToolbar = ({
	readout,
	resolution,
	chartType,
	price,
	volume,
	replayActive,
	onCompare,
	onUndo,
	onRedo,
	onResolution,
	onChartType,
	onPrice,
	onVolume,
	onIndicators,
	onAlert,
	onReplay,
	onExport,
	onShortcuts,
	onChartSettings,
	templates,
	layout,
}: TopToolbarProps) => {
	const { toolbar, chartTypes, priceSides, chartSettings } = workbenchCopy
	const ChartIcon = CHART_ICONS[chartType]
	const { canUndo, canRedo } = useHistoryFlags()

	return (
		<header className="no-scrollbar relative flex h-14 shrink-0 items-center gap-1 border-b bg-chrome px-3 max-md:overflow-x-auto max-md:overflow-y-hidden max-md:*:shrink-0 min-[1720px]:gap-2">
			<Link
				to="/"
				aria-label="NkEdge"
				className="mr-1 flex size-8 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
			>
				<Logo className="h-5 w-auto text-foreground" />
			</Link>
			<Group>
				{readout}
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="ghost"
							aria-label={toolbar.compare}
							onClick={onCompare}
							size="icon"
						>
							<NkCirclePlus />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.compare}</TooltipContent>
				</Tooltip>
			</Group>
			<Group>
				<IntervalPicker resolution={resolution} onResolution={onResolution} />
				<DropdownMenu>
					<Tooltip>
						<TooltipTrigger asChild>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" aria-label={toolbar.chartType}>
									<ChartIcon />
								</Button>
							</DropdownMenuTrigger>
						</TooltipTrigger>
						<TooltipContent>{toolbar.chartType}</TooltipContent>
					</Tooltip>
					<DropdownMenuContent className="w-auto">
						<DropdownMenuRadioGroup
							value={chartType}
							onValueChange={(value) => isChartKind(value) && onChartType(value)}
						>
							{CHART_GROUPS.map((group, index) => (
								<Fragment key={group.join()}>
									{index > 0 && <DropdownMenuSeparator />}
									{group.map((type) => {
										const Icon = CHART_ICONS[type]
										return (
											<DropdownMenuRadioItem key={type} value={type}>
												<Icon className="size-4" /> {chartTypes[type]}
											</DropdownMenuRadioItem>
										)
									})}
								</Fragment>
							))}
						</DropdownMenuRadioGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</Group>
			<Group>
				<Button
					variant="ghost"
					title={toolbar.indicators}
					onClick={onIndicators}
					className={ACTION}
				>
					<NkIndicators /> <span className={LABEL}>{toolbar.indicators}</span>
				</Button>
				{templates}
				{layout}
			</Group>
			<Group>
				<Button variant="ghost" title={toolbar.alert} onClick={onAlert} className={ACTION}>
					<NkAlert /> <span className={LABEL}>{toolbar.alert}</span>
				</Button>
				<Button
					variant="ghost"
					aria-pressed={replayActive}
					title={toolbar.replay}
					onClick={onReplay}
					className={cn(ACTION, replayActive && 'bg-muted text-foreground')}
				>
					<NkSkipBack /> <span className={LABEL}>{toolbar.replay}</span>
				</Button>
			</Group>
			<Group>
				<Button
					variant="ghost"
					size="icon"
					aria-label={toolbar.undo}
					disabled={!canUndo}
					onClick={onUndo}
				>
					<NkUndo />
				</Button>
				<Button
					variant="ghost"
					size="icon"
					aria-label={toolbar.redo}
					disabled={!canRedo}
					onClick={onRedo}
				>
					<NkRedo />
				</Button>
			</Group>
			<div className="ml-auto flex items-center gap-0.5">
				<DropdownMenu>
					<Tooltip>
						<TooltipTrigger asChild>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon" aria-label={toolbar.settings}>
									<NkSettings />
								</Button>
							</DropdownMenuTrigger>
						</TooltipTrigger>
						<TooltipContent>{toolbar.settings}</TooltipContent>
					</Tooltip>
					<DropdownMenuContent align="end" className="w-56">
						<DropdownMenuItem onSelect={onChartSettings}>
							<NkSettings /> {chartSettings.open}
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuLabel>{toolbar.priceSide}</DropdownMenuLabel>
						<DropdownMenuRadioGroup
							value={price}
							onValueChange={(value) => isPrice(value) && onPrice(value)}
						>
							{PRICE_SIDES.map((side) => (
								<DropdownMenuRadioItem key={side} value={side}>
									{priceSides[side]}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
						<DropdownMenuSeparator />
						<DropdownMenuCheckboxItem checked={volume} onCheckedChange={onVolume}>
							{toolbar.volume}
						</DropdownMenuCheckboxItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={onExport}>
							<NkDownload /> {toolbar.exportData}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onShortcuts}>
							<NkKeyboard /> {toolbar.shortcuts}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="ghost"
							size="icon"
							aria-label={toolbar.fullscreen}
							onClick={toggleFullscreen}
						>
							<NkFullscreen />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.fullscreen}</TooltipContent>
				</Tooltip>
				<SaveState quiet className="relative max-2xl:[&>span]:sr-only" />
				<NotificationBell />
				<ThemeMenu />
			</div>
		</header>
	)
}
