import {
	IconArrowsVertical,
	IconBell,
	IconChartArea,
	IconChartAreaLine,
	IconChartBar,
	IconChartCandle,
	IconChartDots,
	IconChartHistogram,
	IconChartLine,
	IconStairs,
	IconPlayerTrackNext,
	IconArrowBackUp,
	IconArrowForwardUp,
	IconCode,
	IconGitCompare,
	IconKeyboard,
	IconLayoutSidebarRight,
	IconReportAnalytics,
	IconSearch,
	IconStack2,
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
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Logo } from '@ui/logo'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { PRICE_SIDES } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import { RESOLUTIONS } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'
import { useWorkbenchCopy } from '../locales'
import type { ScaleMode } from '../chart/workbench-layer'
import { useHistoryFlags } from '../state/workbench-store'
import { CHART_GROUPS } from '../engine/chart-groups'
import { CHART_TYPES, SCALE_MODES } from '../state/workbench-state'
import type { ChartKind } from '../state/workbench-state'

type TopToolbarProps = {
	symbol: string | undefined
	resolution: ResolutionCode
	chartType: ChartKind
	price: PriceSide
	volume: boolean
	editorOpen: boolean
	testerOpen: boolean
	alertsOpen: boolean
	replayActive: boolean
	scale: ScaleMode
	watchlistOpen: boolean
	onSearch: () => void
	onCompare: () => void
	onUndo: () => void
	onRedo: () => void
	onResolution: (code: ResolutionCode) => void
	onChartType: (type: ChartKind) => void
	onPrice: (price: PriceSide) => void
	onVolume: () => void
	onIndicators: () => void
	onEditor: () => void
	onTester: () => void
	onAlerts: () => void
	onReplay: () => void
	onScale: (scale: ScaleMode) => void
	onWatchlist: () => void
	onShortcuts: () => void
	templates: React.ReactNode
}

const CHART_ICONS: Record<ChartKind, TablerIcon> = {
	candles: IconChartCandle,
	hollow: IconChartCandle,
	bars: IconChartBar,
	heikin: IconChartCandle,
	renko: IconChartBar,
	linebreak: IconChartCandle,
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
const isScale = (value: string): value is ScaleMode => SCALE_MODES.some((mode) => mode === value)

const Separator = () => <span aria-hidden className="mx-1 h-5 w-px bg-border" />

const ToggleButton = ({
	label,
	active,
	onClick,
	children,
}: {
	label: string
	active: boolean
	onClick: () => void
	children: React.ReactNode
}) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant="ghost"
				size="icon"
				aria-label={label}
				aria-pressed={active}
				onClick={onClick}
				className={cn(active && 'bg-muted text-foreground')}
			>
				{children}
			</Button>
		</TooltipTrigger>
		<TooltipContent>{label}</TooltipContent>
	</Tooltip>
)

export const TopToolbar = ({
	symbol,
	resolution,
	chartType,
	price,
	volume,
	editorOpen,
	testerOpen,
	alertsOpen,
	replayActive,
	scale,
	watchlistOpen,
	onSearch,
	onCompare,
	onUndo,
	onRedo,
	onResolution,
	onChartType,
	onPrice,
	onVolume,
	onIndicators,
	onEditor,
	onTester,
	onAlerts,
	onReplay,
	onScale,
	onWatchlist,
	onShortcuts,
	templates,
}: TopToolbarProps) => {
	const { toolbar, chartTypes, priceSides, scales, scalesShort } = useWorkbenchCopy()
	const ChartIcon = CHART_ICONS[chartType]
	const { canUndo, canRedo } = useHistoryFlags()

	return (
		<header className="flex h-12 shrink-0 items-center gap-1 border-b bg-background px-2">
			<Link
				to="/"
				aria-label="NkEdge"
				className="mr-1 flex size-8 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
			>
				<Logo className="h-5 w-auto text-foreground" />
			</Link>
			<Button
				variant="ghost"
				onClick={onSearch}
				aria-label={toolbar.search}
				className="gap-2 font-semibold"
			>
				<IconSearch />
				<span className="font-mono">{symbol ?? toolbar.search}</span>
			</Button>
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						variant="ghost"
						size="icon"
						aria-label={toolbar.compare}
						onClick={onCompare}
					>
						<IconGitCompare />
					</Button>
				</TooltipTrigger>
				<TooltipContent>{toolbar.compare}</TooltipContent>
			</Tooltip>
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
			<Separator />
			<fieldset className="m-0 flex items-center overflow-x-auto border-0 p-0">
				<legend className="sr-only">{toolbar.resolution}</legend>
				{RESOLUTIONS.map((item) => (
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
			</fieldset>
			<Separator />
			<DropdownMenu>
				<Tooltip>
					<TooltipTrigger asChild>
						<DropdownMenuTrigger asChild>
							<Button variant="ghost" size="icon" aria-label={toolbar.chartType}>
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
			<Button variant="ghost" onClick={onIndicators}>
				<IconStack2 /> {toolbar.indicators}
			</Button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						aria-label={toolbar.priceSide}
						className="font-mono text-xs"
					>
						{priceSides[price]}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent className="w-auto">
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
				</DropdownMenuContent>
			</DropdownMenu>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						aria-label={toolbar.scale}
						className="font-mono text-xs"
					>
						{scalesShort[scale]}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent className="w-auto">
					<DropdownMenuRadioGroup
						value={scale}
						onValueChange={(value) => isScale(value) && onScale(value)}
					>
						{SCALE_MODES.map((mode) => (
							<DropdownMenuRadioItem key={mode} value={mode}>
								{scales[mode]}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
			<Button
				variant="ghost"
				aria-pressed={volume}
				onClick={onVolume}
				className={cn(volume && 'bg-muted text-foreground')}
			>
				{toolbar.volume}
			</Button>
			<div className="ml-auto flex items-center gap-1">
				<ToggleButton label={toolbar.replay} active={replayActive} onClick={onReplay}>
					<IconPlayerTrackNext />
				</ToggleButton>
				<ToggleButton label={toolbar.editor} active={editorOpen} onClick={onEditor}>
					<IconCode />
				</ToggleButton>
				<ToggleButton label={toolbar.tester} active={testerOpen} onClick={onTester}>
					<IconReportAnalytics />
				</ToggleButton>
				<ToggleButton label={toolbar.alerts} active={alertsOpen} onClick={onAlerts}>
					<IconBell />
				</ToggleButton>
				<ToggleButton
					label={toolbar.watchlist}
					active={watchlistOpen}
					onClick={onWatchlist}
				>
					<IconLayoutSidebarRight />
				</ToggleButton>
				{templates}
				<ToggleButton label={toolbar.shortcuts} active={false} onClick={onShortcuts}>
					<IconKeyboard />
				</ToggleButton>
				<Separator />
				<LanguageSwitcher />
				<ThemeMenu />
			</div>
		</header>
	)
}
