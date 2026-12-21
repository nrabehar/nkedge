import {
	IconArrowBackUp,
	IconArrowForwardUp,
	IconArrowsMaximize,
	IconArrowsVertical,
	IconBellPlus,
	IconChartArea,
	IconChartAreaLine,
	IconChartBar,
	IconChartCandle,
	IconChartDots,
	IconChartHistogram,
	IconChartInfographic,
	IconChartLine,
	IconCirclePlus,
	IconDownload,
	IconKeyboard,
	IconPlayerTrackPrev,
	IconSearch,
	IconSettings,
	IconStairs,
} from '@tabler/icons-react'
import type { TablerIcon } from '@tabler/icons-react'
import { Fragment } from 'react'
import { Link } from '@tanstack/react-router'

import { ThemeMenu } from '@/app/layouts/theme-menu'
import { LanguageSwitcher } from '@/shared/i18n'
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
import { EXTRA_RESOLUTIONS, MAIN_RESOLUTIONS, RESOLUTIONS } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'
import { useWorkbenchCopy } from '../locales'
import { useHistoryFlags } from '../state/workbench-store'
import { CHART_GROUPS } from '../engine/chart-groups'
import { CHART_TYPES } from '../state/workbench-state'
import type { ChartKind } from '../state/workbench-state'

type TopToolbarProps = {
	symbol: string | undefined
	resolution: ResolutionCode
	chartType: ChartKind
	price: PriceSide
	volume: boolean
	replayActive: boolean
	onSearch: () => void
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

const CHART_ICONS: Record<ChartKind, TablerIcon> = {
	candles: IconChartCandle,
	hollow: IconChartCandle,
	bars: IconChartBar,
	heikin: IconChartCandle,
	renko: IconChartBar,
	linebreak: IconChartCandle,
	range: IconChartBar,
	kagi: IconChartLine,
	pointfigure: IconChartDots,
	line: IconChartLine,
	markers: IconChartDots,
	stepline: IconStairs,
	area: IconChartArea,
	baseline: IconChartAreaLine,
	columns: IconChartHistogram,
	highlow: IconArrowsVertical,
}

const isChartKind = (value: string): value is ChartKind =>
	CHART_TYPES.some((type) => type === value)
const isPrice = (value: string): value is PriceSide => PRICE_SIDES.some((side) => side === value)

const toggleFullscreen = () => {
	if (document.fullscreenElement) void document.exitFullscreen()
	else void document.documentElement.requestFullscreen()
}

const Separator = () => <span aria-hidden className="mx-1 h-5 w-px bg-border" />

export const TopToolbar = ({
	symbol,
	resolution,
	chartType,
	price,
	volume,
	replayActive,
	onSearch,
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
	const { toolbar, chartTypes, priceSides, chartSettings } = useWorkbenchCopy()
	const ChartIcon = CHART_ICONS[chartType]
	const extraSelected = EXTRA_RESOLUTIONS.find((item) => item.code === resolution)
	const { canUndo, canRedo } = useHistoryFlags()

	return (
		<header className="flex h-12 shrink-0 items-center gap-0.5 border-b bg-background px-2">
			<Link
				to="/"
				aria-label="NkEdge"
				className="mr-1 flex size-8 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
			>
				<Logo className="h-5 w-auto text-foreground" />
			</Link>
			<div className="flex items-center rounded-lg border">
				<Button
					variant="ghost"
					onClick={onSearch}
					aria-label={toolbar.search}
					className="gap-2 rounded-r-none font-semibold"
				>
					<IconSearch />
					<span className="font-mono">{symbol ?? toolbar.search}</span>
				</Button>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="ghost"
							aria-label={toolbar.compare}
							onClick={onCompare}
							size="icon"
							className="rounded-l-none border-l"
						>
							<IconCirclePlus />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.compare}</TooltipContent>
				</Tooltip>
			</div>
			<Separator />
			<fieldset className="m-0 flex items-center overflow-x-auto border-0 p-0">
				<legend className="sr-only">{toolbar.resolution}</legend>
				{MAIN_RESOLUTIONS.map((item) => (
					<Button
						key={item.code}
						aria-pressed={resolution === item.code}
						variant="ghost"
						size="sm"
						onClick={() => onResolution(item.code)}
						className={cn(
							'px-2 font-mono text-xs',
							resolution === item.code
								? 'bg-muted text-foreground'
								: 'text-muted-foreground',
						)}
					>
						{item.label}
					</Button>
				))}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							variant="ghost"
							size="sm"
							aria-label={toolbar.moreIntervals}
							className={cn(
								'px-2 font-mono text-xs',
								extraSelected
									? 'bg-muted text-foreground'
									: 'text-muted-foreground',
							)}
						>
							{extraSelected?.label ?? '···'}
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent className="max-h-80 w-24">
						<DropdownMenuRadioGroup
							value={resolution}
							onValueChange={(code) => {
								const next = RESOLUTIONS.find((item) => item.code === code)
								if (next) onResolution(next.code)
							}}
						>
							{EXTRA_RESOLUTIONS.map((item) => (
								<DropdownMenuRadioItem key={item.code} value={item.code}>
									{item.label}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</fieldset>
			<Separator />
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
			<Separator />
			<Button variant="ghost" onClick={onIndicators} className="gap-2">
				<IconChartInfographic /> {toolbar.indicators}
			</Button>
			{templates}
			{layout}
			<Separator />
			<Button variant="ghost" onClick={onAlert} className="gap-2">
				<IconBellPlus /> {toolbar.alert}
			</Button>
			<Button
				variant="ghost"
				aria-pressed={replayActive}
				onClick={onReplay}
				className={cn('gap-2', replayActive && 'bg-muted text-foreground')}
			>
				<IconPlayerTrackPrev /> {toolbar.replay}
			</Button>
			<Separator />
			<Button
				variant="ghost"
				size="icon"
				aria-label={toolbar.undo}
				disabled={!canUndo}
				onClick={onUndo}
			>
				<IconArrowBackUp />
			</Button>
			<Button
				variant="ghost"
				size="icon"
				aria-label={toolbar.redo}
				disabled={!canRedo}
				onClick={onRedo}
			>
				<IconArrowForwardUp />
			</Button>
			<div className="ml-auto flex items-center gap-1">
				<DropdownMenu>
					<Tooltip>
						<TooltipTrigger asChild>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon" aria-label={toolbar.settings}>
									<IconSettings />
								</Button>
							</DropdownMenuTrigger>
						</TooltipTrigger>
						<TooltipContent>{toolbar.settings}</TooltipContent>
					</Tooltip>
					<DropdownMenuContent align="end" className="w-56">
						<DropdownMenuItem onSelect={onChartSettings}>
							<IconSettings /> {chartSettings.open}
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
							<IconDownload /> {toolbar.exportData}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onShortcuts}>
							<IconKeyboard /> {toolbar.shortcuts}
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
							<IconArrowsMaximize />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.fullscreen}</TooltipContent>
				</Tooltip>
				<Separator />
				<LanguageSwitcher />
				<ThemeMenu />
			</div>
		</header>
	)
}
