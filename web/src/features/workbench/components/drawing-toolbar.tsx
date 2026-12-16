import {
	IconChevronLeft,
	IconChevronRight,
	IconEye,
	IconEyeOff,
	IconLock,
	IconLockOpen,
	IconMagnet,
	IconPencilPlus,
	IconRuler2,
	IconStar,
	IconStarFilled,
	IconTrash,
	IconWaveSine,
	IconZoomIn,
} from '@tabler/icons-react'
import { useState } from 'react'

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

import { toolShortcutKeys } from '../engine/shortcuts'
import { BUILTIN_TOOLS, toolLabel, TOOLBAR_BUTTONS } from '../library/builtin-tools'
import type { BuiltinTool, ToolbarButton } from '../library/builtin-tools'
import { useWorkbenchCopy } from '../locales'
import { CURSORS } from '../state/workbench-state'
import type { CursorMode } from '../state/workbench-state'

import { CursorGlyph, ToolGlyph } from './tool-icons'

export type UserTool = { id: string; name: string }

export const MEASURE_TOOL = 'builtin:tool:measure'
export const ZOOM_TOOL = 'zoom'

type DrawingToolbarProps = {
	activeTool: string | undefined
	userTools: readonly UserTool[]
	cursor: CursorMode
	magnet: boolean
	hidden: boolean
	stay: boolean
	locked: boolean
	favoritesShown: boolean
	favorites: readonly string[]
	hasDrawings: boolean
	onTool: (id: string | undefined) => void
	onCursor: (cursor: CursorMode) => void
	onMagnet: () => void
	onHidden: () => void
	onStay: () => void
	onLocked: () => void
	onFavoritesBar: () => void
	onFavorite: (id: string) => void
	onClear: () => void
}

const toolsOf = (button: ToolbarButton): BuiltinTool[] =>
	BUILTIN_TOOLS.filter((tool) => button.sections.includes(tool.group))

const Keys = ({ keys }: { keys: readonly string[] }) => (
	<span className="flex gap-0.5">
		{keys.map((key) => (
			<kbd
				key={key}
				className="rounded border border-border bg-muted px-1.5 font-mono text-[11px] leading-5 text-muted-foreground"
			>
				{key}
			</kbd>
		))}
	</span>
)

const Hint = ({ label, keys }: { label: string; keys?: readonly string[] | undefined }) => (
	<TooltipContent
		side="right"
		sideOffset={8}
		className="gap-3 bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg ring-1 ring-border"
	>
		<span>{label}</span>
		{keys && <Keys keys={keys} />}
	</TooltipContent>
)

const RailButton = ({
	label,
	keys,
	active = false,
	disabled = false,
	onClick,
	children,
}: {
	label: string
	keys?: readonly string[] | undefined
	active?: boolean
	disabled?: boolean
	onClick?: () => void
	children: React.ReactNode
}) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant={active ? 'secondary' : 'ghost'}
				size="icon-lg"
				aria-label={label}
				aria-pressed={active}
				disabled={disabled}
				onClick={onClick}
				className={cn(
					'size-10 rounded-md',
					active ? 'text-primary' : 'text-muted-foreground',
				)}
			>
				{children}
			</Button>
		</TooltipTrigger>
		<Hint label={label} keys={keys} />
	</Tooltip>
)

const Flyout = ({
	label,
	more,
	icon,
	active,
	keys,
	onMain,
	children,
}: {
	label: string
	more: string
	icon: React.ReactNode
	active: boolean
	keys?: readonly string[] | undefined
	onMain: () => void
	children: React.ReactNode
}) => {
	const [open, setOpen] = useState(false)
	return (
		<div className="group/flyout relative flex items-center">
			<RailButton label={label} keys={keys} active={active} onClick={onMain}>
				{icon}
			</RailButton>
			<DropdownMenu open={open} onOpenChange={setOpen}>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						aria-label={`${label} · ${more}`}
						className={cn(
							'absolute top-1/2 -right-2.5 flex h-9 w-3.5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-sm border border-l-0 bg-muted text-muted-foreground opacity-0 outline-none group-hover/flyout:opacity-100 hover:text-foreground focus-visible:opacity-100',
							open && 'opacity-100',
						)}
					>
						{open ? (
							<IconChevronLeft className="size-3" />
						) : (
							<IconChevronRight className="size-3" />
						)}
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					side="right"
					align="start"
					sideOffset={14}
					className="max-h-[calc(100dvh-4rem)] w-80 p-0 py-2"
				>
					{children}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	)
}

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
	<DropdownMenuLabel className="px-4 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
		{children}
	</DropdownMenuLabel>
)

const stop = (event: React.SyntheticEvent) => {
	event.stopPropagation()
}

const ToolItem = ({
	tool,
	favorite,
	onPick,
	onFavorite,
}: {
	tool: BuiltinTool
	favorite: boolean
	onPick: () => void
	onFavorite: () => void
}) => {
	const { drawings: copy } = useWorkbenchCopy()
	const keys = toolShortcutKeys(tool.id)
	return (
		<DropdownMenuItem onSelect={onPick} className="group h-9 gap-3 rounded-none px-4 text-sm">
			<ToolGlyph
				icon={tool.icon}
				className="size-7 text-muted-foreground group-focus:text-foreground"
			/>
			<span className="flex-1 truncate">{toolLabel(copy.tools, tool.id, tool.name)}</span>
			{keys && <Keys keys={keys} />}
			<button
				type="button"
				aria-label={favorite ? copy.removeFavorite : copy.addFavorite}
				aria-pressed={favorite}
				onPointerDown={stop}
				onPointerUp={stop}
				onClick={(event) => {
					event.preventDefault()
					event.stopPropagation()
					onFavorite()
				}}
				className={cn(
					'flex size-6 cursor-pointer items-center justify-center rounded-sm outline-none hover:text-warning focus-visible:opacity-100',
					favorite
						? 'text-warning'
						: 'text-muted-foreground opacity-0 group-hover:opacity-100',
				)}
			>
				{favorite ? <IconStarFilled className="size-4" /> : <IconStar className="size-4" />}
			</button>
		</DropdownMenuItem>
	)
}

const ToolsButton = ({
	button,
	activeTool,
	favorites,
	onTool,
	onFavorite,
}: {
	button: ToolbarButton
	activeTool: string | undefined
	favorites: readonly string[]
	onTool: (id: string) => void
	onFavorite: (id: string) => void
}) => {
	const { drawings: copy } = useWorkbenchCopy()
	const [last, setLast] = useState<string>()
	const tools = toolsOf(button)
	const current = tools.find((tool) => tool.id === activeTool)
	const shown = current ?? tools.find((tool) => tool.id === last) ?? tools[0]
	const pick = (id: string) => {
		setLast(id)
		onTool(id)
	}
	return (
		<Flyout
			label={shown ? toolLabel(copy.tools, shown.id, shown.name) : copy.buttons[button.id]}
			keys={shown ? toolShortcutKeys(shown.id) : undefined}
			more={copy.buttons[button.id]}
			icon={<ToolGlyph icon={shown?.icon ?? 'trend'} className="size-7" />}
			active={current !== undefined}
			onMain={() => shown && pick(shown.id)}
		>
			{button.sections.map((section, index) => {
				const members = tools.filter((tool) => tool.group === section)
				if (members.length === 0) return null
				return (
					<div key={section}>
						{index > 0 && <DropdownMenuSeparator />}
						<SectionTitle>{copy.groups[section]}</SectionTitle>
						{members.map((tool) => (
							<ToolItem
								key={tool.id}
								tool={tool}
								favorite={favorites.includes(tool.id)}
								onPick={() => pick(tool.id)}
								onFavorite={() => onFavorite(tool.id)}
							/>
						))}
					</div>
				)
			})}
		</Flyout>
	)
}

const Separator = () => <span aria-hidden className="my-2 h-px w-8 bg-border" />

const railIcon = 'size-7'

export const DrawingToolbar = ({
	activeTool,
	userTools,
	cursor,
	magnet,
	hidden,
	stay,
	locked,
	favoritesShown,
	favorites,
	hasDrawings,
	onTool,
	onCursor,
	onMagnet,
	onHidden,
	onStay,
	onLocked,
	onFavoritesBar,
	onFavorite,
	onClear,
}: DrawingToolbarProps) => {
	const { drawings: copy } = useWorkbenchCopy()
	const custom = userTools.find((tool) => tool.id === activeTool)
	return (
		<nav
			aria-label={copy.toolbar}
			className="flex w-[52px] shrink-0 flex-col items-center gap-1 overflow-x-clip overflow-y-auto border-r bg-background py-2"
		>
			<Flyout
				label={copy.cursors[cursor]}
				more={copy.cursor}
				icon={<CursorGlyph mode={cursor} className="size-7" />}
				active={activeTool === undefined}
				onMain={() => onTool(undefined)}
			>
				<SectionTitle>{copy.cursor}</SectionTitle>
				{CURSORS.map((mode) => {
					return (
						<DropdownMenuItem
							key={mode}
							onSelect={() => {
								onCursor(mode)
								onTool(undefined)
							}}
							className="h-9 gap-3 rounded-none px-4"
						>
							<CursorGlyph mode={mode} className="size-7 text-muted-foreground" />
							{copy.cursors[mode]}
						</DropdownMenuItem>
					)
				})}
			</Flyout>
			{TOOLBAR_BUTTONS.map((button) => (
				<ToolsButton
					key={button.id}
					button={button}
					activeTool={activeTool}
					favorites={favorites}
					onTool={onTool}
					onFavorite={onFavorite}
				/>
			))}
			{userTools.length > 0 && (
				<Flyout
					label={copy.myTools}
					more={copy.myTools}
					icon={<IconWaveSine className={railIcon} stroke={1.2} />}
					active={custom !== undefined}
					onMain={() => userTools[0] && onTool(userTools[0].id)}
				>
					<SectionTitle>{copy.myTools}</SectionTitle>
					{userTools.map((tool) => (
						<DropdownMenuItem
							key={tool.id}
							onSelect={() => onTool(tool.id)}
							className="h-9 rounded-none px-4"
						>
							{tool.name}
						</DropdownMenuItem>
					))}
				</Flyout>
			)}
			<Separator />
			<RailButton
				label={toolLabel(copy.tools, MEASURE_TOOL, 'Measure')}
				active={activeTool === MEASURE_TOOL}
				onClick={() => onTool(MEASURE_TOOL)}
			>
				<IconRuler2 className={railIcon} stroke={1.2} />
			</RailButton>
			<RailButton
				label={copy.zoom}
				active={activeTool === ZOOM_TOOL}
				onClick={() => onTool(ZOOM_TOOL)}
			>
				<IconZoomIn className={railIcon} stroke={1.2} />
			</RailButton>
			<Separator />
			<RailButton label={copy.magnet} active={magnet} onClick={onMagnet}>
				<IconMagnet className={railIcon} stroke={1.2} />
			</RailButton>
			<RailButton label={copy.stay} active={stay} onClick={onStay}>
				<IconPencilPlus className={railIcon} stroke={1.2} />
			</RailButton>
			<RailButton
				label={locked ? copy.unlockAll : copy.lockAll}
				active={locked}
				onClick={onLocked}
			>
				{locked ? (
					<IconLock className={railIcon} stroke={1.2} />
				) : (
					<IconLockOpen className={railIcon} stroke={1.2} />
				)}
			</RailButton>
			<RailButton label={hidden ? copy.show : copy.hide} active={hidden} onClick={onHidden}>
				{hidden ? (
					<IconEyeOff className={railIcon} stroke={1.2} />
				) : (
					<IconEye className={railIcon} stroke={1.2} />
				)}
			</RailButton>
			<Separator />
			<RailButton label={copy.clear} disabled={!hasDrawings} onClick={onClear}>
				<IconTrash className={railIcon} stroke={1.2} />
			</RailButton>
			<span className="mt-auto" />
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						variant="ghost"
						size="icon-lg"
						aria-label={copy.favoritesBar}
						aria-pressed={favoritesShown}
						onClick={onFavoritesBar}
						className={cn(
							'size-9 rounded-md',
							favoritesShown
								? 'bg-foreground text-background hover:bg-foreground/90 hover:text-background'
								: 'text-muted-foreground',
						)}
					>
						{favoritesShown ? (
							<IconStarFilled className="size-5" />
						) : (
							<IconStar className="size-5" stroke={1.2} />
						)}
					</Button>
				</TooltipTrigger>
				<Hint label={copy.favoritesBar} />
			</Tooltip>
		</nav>
	)
}
