import {
	IconActivity,
	IconActivityHeartbeat,
	IconArrowBigDown,
	IconArrowBigUp,
	IconArrowNarrowRight,
	IconArrowRight,
	IconArrowUpRight,
	IconArrowsHorizontal,
	IconArrowsVertical,
	IconBinaryTree2,
	IconBoxAlignTop,
	IconChartArcs,
	IconColumns3,
	IconInfoCircle,
	IconLayoutDistributeVertical,
	IconMountain,
	IconOval,
	IconRepeat,
	IconTag,
	IconTimeline,
	IconTimelineEvent,
	IconEye,
	IconEyeOff,
	IconLayoutDistributeHorizontal,
	IconLine,
	IconMagnet,
	IconMinus,
	IconPlus,
	IconPointer,
	IconRectangle,
	IconRuler2,
	IconSeparatorVertical,
	IconStack2,
	IconTrash,
	IconTriangle,
	IconTrendingUp,
	IconTypography,
	IconWaveSine,
} from '@tabler/icons-react'
import type { TablerIcon } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { BUILTIN_TOOLS, toolLabel, TOOL_GROUPS } from '../library/builtin-tools'
import type { BuiltinTool, ToolGroup, ToolIcon } from '../library/builtin-tools'
import { useWorkbenchCopy } from '../locales'

export type UserTool = { id: string; name: string }

type DrawingToolbarProps = {
	activeTool: string | undefined
	userTools: readonly UserTool[]
	magnet: boolean
	hidden: boolean
	hasDrawings: boolean
	onTool: (id: string | undefined) => void
	onMagnet: () => void
	onHidden: () => void
	onClear: () => void
}

const ICONS: Record<ToolIcon, TablerIcon> = {
	trend: IconTrendingUp,
	ray: IconArrowUpRight,
	extended: IconLine,
	horizontal: IconMinus,
	horizontalRay: IconArrowNarrowRight,
	vertical: IconSeparatorVertical,
	channel: IconLayoutDistributeHorizontal,
	pitchfork: IconWaveSine,
	fib: IconStack2,
	rectangle: IconRectangle,
	long: IconArrowBigUp,
	short: IconArrowBigDown,
	note: IconTypography,
	measure: IconRuler2,
	cross: IconPlus,
	fibExtension: IconChartArcs,
	triangle: IconTriangle,
	priceRange: IconArrowsVertical,
	dateRange: IconArrowsHorizontal,
	arrow: IconArrowRight,
	info: IconInfoCircle,
	ellipse: IconOval,
	flat: IconBoxAlignTop,
	disjoint: IconLayoutDistributeVertical,
	schiff: IconBinaryTree2,
	abcd: IconTimeline,
	xabcd: IconTimelineEvent,
	headShoulders: IconMountain,
	impulse: IconActivity,
	correction: IconActivityHeartbeat,
	cycle: IconRepeat,
	timeZones: IconColumns3,
	label: IconTag,
}

const toolsOf = (group: ToolGroup): BuiltinTool[] =>
	BUILTIN_TOOLS.filter((tool) => tool.group === group)

const IconButton = ({
	label,
	active = false,
	disabled = false,
	onClick,
	children,
}: {
	label: string
	active?: boolean
	disabled?: boolean
	onClick?: () => void
	children: React.ReactNode
}) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant={active ? 'secondary' : 'ghost'}
				size="icon-sm"
				aria-label={label}
				aria-pressed={active}
				disabled={disabled}
				onClick={onClick}
				className={cn(active && 'text-primary')}
			>
				{children}
			</Button>
		</TooltipTrigger>
		<TooltipContent side="right">{label}</TooltipContent>
	</Tooltip>
)

const GroupMenu = ({
	group,
	activeTool,
	onTool,
}: {
	group: ToolGroup
	activeTool: string | undefined
	onTool: (id: string) => void
}) => {
	const { drawings: copy } = useWorkbenchCopy()
	const tools = toolsOf(group)
	const current = tools.find((tool) => tool.id === activeTool)
	const Icon = ICONS[(current ?? tools[0])?.icon ?? 'trend']
	return (
		<DropdownMenu>
			<Tooltip>
				<TooltipTrigger asChild>
					<DropdownMenuTrigger asChild>
						<Button
							variant={current ? 'secondary' : 'ghost'}
							size="icon-sm"
							aria-label={copy.groups[group]}
							className={cn(current && 'text-primary')}
						>
							<Icon />
						</Button>
					</DropdownMenuTrigger>
				</TooltipTrigger>
				<TooltipContent side="right">{copy.groups[group]}</TooltipContent>
			</Tooltip>
			<DropdownMenuContent side="right" align="start" className="w-56">
				<DropdownMenuLabel>{copy.groups[group]}</DropdownMenuLabel>
				{tools.map((tool) => {
					const ToolIconComponent = ICONS[tool.icon]
					return (
						<DropdownMenuItem key={tool.id} onSelect={() => onTool(tool.id)}>
							<ToolIconComponent />
							{toolLabel(copy.tools, tool.id, tool.name)}
						</DropdownMenuItem>
					)
				})}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export const DrawingToolbar = ({
	activeTool,
	userTools,
	magnet,
	hidden,
	hasDrawings,
	onTool,
	onMagnet,
	onHidden,
	onClear,
}: DrawingToolbarProps) => {
	const { drawings: copy } = useWorkbenchCopy()
	const custom = userTools.find((tool) => tool.id === activeTool)
	return (
		<nav
			aria-label={copy.toolbar}
			className="flex w-11 shrink-0 flex-col items-center gap-1 border-r bg-background py-2"
		>
			<IconButton
				label={copy.cursor}
				active={activeTool === undefined}
				onClick={() => onTool(undefined)}
			>
				<IconPointer />
			</IconButton>
			<span aria-hidden className="my-1 h-px w-6 bg-border" />
			{TOOL_GROUPS.map((group) => (
				<GroupMenu key={group} group={group} activeTool={activeTool} onTool={onTool} />
			))}
			{userTools.length > 0 && (
				<DropdownMenu>
					<Tooltip>
						<TooltipTrigger asChild>
							<DropdownMenuTrigger asChild>
								<Button
									variant={custom ? 'secondary' : 'ghost'}
									size="icon-sm"
									aria-label={copy.myTools}
									className={cn(custom && 'text-primary')}
								>
									<IconWaveSine />
								</Button>
							</DropdownMenuTrigger>
						</TooltipTrigger>
						<TooltipContent side="right">{copy.myTools}</TooltipContent>
					</Tooltip>
					<DropdownMenuContent side="right" align="start" className="w-56">
						<DropdownMenuLabel>{copy.myTools}</DropdownMenuLabel>
						<DropdownMenuSeparator />
						{userTools.map((tool) => (
							<DropdownMenuItem key={tool.id} onSelect={() => onTool(tool.id)}>
								{tool.name}
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
			<span aria-hidden className="my-1 h-px w-6 bg-border" />
			<IconButton label={copy.magnet} active={magnet} onClick={onMagnet}>
				<IconMagnet />
			</IconButton>
			<IconButton label={hidden ? copy.show : copy.hide} active={hidden} onClick={onHidden}>
				{hidden ? <IconEyeOff /> : <IconEye />}
			</IconButton>
			<IconButton label={copy.clear} disabled={!hasDrawings} onClick={onClear}>
				<IconTrash />
			</IconButton>
		</nav>
	)
}
