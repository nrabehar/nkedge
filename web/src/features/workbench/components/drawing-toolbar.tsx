import {
	NkEye,
	NkEyeOff,
	NkLock,
	NkLockOpen,
	NkMagnet,
	NkMeasure,
	NkPencilPlus,
	NkStar,
	NkStarFilled,
	NkTrash,
	NkWaveSine,
	NkZoomIn,
} from '@/shared/icons'

import { Fragment } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import {
	DropdownMenuCheckboxItem,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
} from '@ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { useCatalog } from '../library/catalog'
import { findBuiltinTool, toolbarButtons } from '../library/builtin-tools'
import { workbenchCopy } from '../copy'
import type { TOOL_DOCKS } from '../state/chart-settings'
import { CURSORS, MAGNET_MODES } from '../state/workbench-state'
import type { CursorMode } from '../state/workbench-state'

import { RailButton } from './rail-button'
import { Flyout, ToolsButton } from './tool-flyout'
import { CURSOR_ICONS } from './tool-icons'

export type UserTool = { id: string; name: string }

export const MEASURE_TOOL = 'builtin:tool:measure'
export const ZOOM_TOOL = 'zoom'

export type ToolDock = (typeof TOOL_DOCKS)[number]

type DrawingToolbarProps = {
	placement: ToolDock
	activeTool: string | undefined
	userTools: readonly UserTool[]
	cursor: CursorMode
	magnet: boolean
	magnetMode: (typeof MAGNET_MODES)[number]
	snapIndicators: boolean
	hidden: boolean
	stay: boolean
	locked: boolean
	lockedIndicators: boolean
	favoritesShown: boolean
	favorites: readonly string[]
	hasDrawings: boolean
	onTool: (id: string | undefined) => void
	onCursor: (cursor: CursorMode) => void
	onMagnet: () => void
	onMagnetMode: (mode: (typeof MAGNET_MODES)[number]) => void
	onSnapIndicators: () => void
	onHidden: () => void
	onStay: () => void
	onLocked: () => void
	onLockedIndicators: () => void
	onFavoritesBar: () => void
	onFavorite: (id: string) => void
	onClear: () => void
}

const NAV: Readonly<Record<ToolDock, string>> = {
	rail: 'w-11 shrink-0 flex-col overflow-x-clip overflow-y-auto border-r bg-background py-2',
	dock: 'absolute bottom-9 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-x-auto overflow-y-clip rounded-lg border bg-popover px-1.5 pt-2 pb-1.5 text-popover-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]',
}

const SEPARATOR: Readonly<Record<ToolDock, string>> = {
	rail: 'my-1 h-px w-6',
	dock: 'mx-1 h-5 w-px shrink-0',
}

const Separator = ({ placement }: { placement: ToolDock }) => (
	<span aria-hidden className={cn('bg-border', SEPARATOR[placement])} />
)

export const DrawingToolbar = ({
	placement,
	activeTool,
	userTools,
	cursor,
	magnet,
	magnetMode,
	snapIndicators,
	hidden,
	stay,
	locked,
	lockedIndicators,
	favoritesShown,
	favorites,
	hasDrawings,
	onTool,
	onCursor,
	onMagnet,
	onMagnetMode,
	onSnapIndicators,
	onHidden,
	onStay,
	onLocked,
	onLockedIndicators,
	onFavoritesBar,
	onFavorite,
	onClear,
}: DrawingToolbarProps) => {
	useCatalog()
	const copy = workbenchCopy.drawings
	const custom = userTools.find((tool) => tool.id === activeTool)
	const CursorIcon = CURSOR_ICONS[cursor]
	const side = placement === 'dock' ? 'top' : 'right'
	return (
		<nav aria-label={copy.toolbar} className={cn('flex items-center gap-1', NAV[placement])}>
			<Flyout
				side={side}
				label={copy.cursors[cursor]}
				more={copy.cursor}
				icon={<CursorIcon />}
				active={activeTool === undefined}
				onMain={() => onTool(undefined)}
			>
				<DropdownMenuLabel>{copy.cursor}</DropdownMenuLabel>
				{CURSORS.map((mode) => {
					const Icon = CURSOR_ICONS[mode]
					return (
						<Fragment key={mode}>
							{mode === 'eraser' && <DropdownMenuSeparator />}
							<DropdownMenuItem
								onSelect={() => {
									onCursor(mode)
									onTool(undefined)
								}}
							>
								<Icon />
								{copy.cursors[mode]}
							</DropdownMenuItem>
						</Fragment>
					)
				})}
			</Flyout>
			{toolbarButtons().map((button) => (
				<ToolsButton
					key={button.id}
					side={side}
					button={button}
					activeTool={activeTool}
					favorites={favorites}
					onTool={onTool}
					onFavorite={onFavorite}
				/>
			))}
			{userTools.length > 0 && (
				<Flyout
					side={side}
					label={copy.myTools}
					more={copy.myTools}
					icon={<NkWaveSine />}
					active={custom !== undefined}
					onMain={() => userTools[0] && onTool(userTools[0].id)}
				>
					<DropdownMenuLabel>{copy.myTools}</DropdownMenuLabel>
					{userTools.map((tool) => (
						<DropdownMenuItem key={tool.id} onSelect={() => onTool(tool.id)}>
							{tool.name}
						</DropdownMenuItem>
					))}
				</Flyout>
			)}
			<Separator placement={placement} />
			<RailButton
				label={findBuiltinTool(MEASURE_TOOL)?.name ?? ''}
				side={side}
				active={activeTool === MEASURE_TOOL}
				onClick={() => onTool(MEASURE_TOOL)}
			>
				<NkMeasure />
			</RailButton>
			<RailButton
				label={copy.zoom}
				side={side}
				active={activeTool === ZOOM_TOOL}
				onClick={() => onTool(ZOOM_TOOL)}
			>
				<NkZoomIn />
			</RailButton>
			<Separator placement={placement} />
			<Flyout
				side={side}
				label={copy.magnet}
				more={copy.magnetMore}
				icon={<NkMagnet />}
				active={magnet}
				onMain={onMagnet}
			>
				<DropdownMenuRadioGroup
					value={magnetMode}
					onValueChange={(mode) => {
						const next = MAGNET_MODES.find((item) => item === mode)
						if (next) onMagnetMode(next)
					}}
				>
					<DropdownMenuRadioItem value="weak">{copy.magnetWeak}</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value="strong">
						{copy.magnetStrong}
					</DropdownMenuRadioItem>
				</DropdownMenuRadioGroup>
				<DropdownMenuSeparator />
				<DropdownMenuCheckboxItem
					checked={snapIndicators}
					onCheckedChange={onSnapIndicators}
				>
					{copy.snapIndicators}
				</DropdownMenuCheckboxItem>
			</Flyout>
			<RailButton label={copy.stay} side={side} active={stay} onClick={onStay}>
				<NkPencilPlus />
			</RailButton>
			<Flyout
				side={side}
				label={locked ? copy.unlockAll : copy.lockAll}
				more={copy.lockMore}
				icon={locked || lockedIndicators ? <NkLock /> : <NkLockOpen />}
				active={locked || lockedIndicators}
				onMain={onLocked}
			>
				<DropdownMenuLabel>{copy.lockMore}</DropdownMenuLabel>
				<DropdownMenuCheckboxItem checked={locked} onCheckedChange={onLocked}>
					{copy.lockAll}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem
					checked={lockedIndicators}
					onCheckedChange={onLockedIndicators}
				>
					{copy.lockIndicators}
				</DropdownMenuCheckboxItem>
			</Flyout>
			<RailButton
				label={hidden ? copy.show : copy.hide}
				side={side}
				active={hidden}
				onClick={onHidden}
			>
				{hidden ? <NkEyeOff /> : <NkEye />}
			</RailButton>
			<Separator placement={placement} />
			<RailButton label={copy.clear} side={side} disabled={!hasDrawings} onClick={onClear}>
				<NkTrash />
			</RailButton>
			{placement === 'rail' && <span className="mt-auto" />}
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						variant={favoritesShown ? 'secondary' : 'ghost'}
						size="icon-sm"
						aria-label={copy.favoritesBar}
						aria-pressed={favoritesShown}
						onClick={onFavoritesBar}
						className={cn(favoritesShown && 'text-warning')}
					>
						{favoritesShown ? <NkStarFilled /> : <NkStar />}
					</Button>
				</TooltipTrigger>
				<TooltipContent side={side}>{copy.favoritesBar}</TooltipContent>
			</Tooltip>
		</nav>
	)
}
