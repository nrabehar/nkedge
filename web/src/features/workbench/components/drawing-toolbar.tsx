import {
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

import { toolLabel, TOOLBAR_BUTTONS } from '../library/builtin-tools'
import { useWorkbenchCopy } from '../locales'
import { CURSORS, MAGNET_MODES } from '../state/workbench-state'
import type { CursorMode } from '../state/workbench-state'

import { RailButton } from './rail-button'
import { Flyout, ToolsButton } from './tool-flyout'
import { CURSOR_ICONS } from './tool-icons'

export type UserTool = { id: string; name: string }

export const MEASURE_TOOL = 'builtin:tool:measure'
export const ZOOM_TOOL = 'zoom'

type DrawingToolbarProps = {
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

const Separator = () => <span aria-hidden className="my-1 h-px w-6 bg-border" />

export const DrawingToolbar = ({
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
	const { drawings: copy } = useWorkbenchCopy()
	const custom = userTools.find((tool) => tool.id === activeTool)
	const CursorIcon = CURSOR_ICONS[cursor]
	return (
		<nav
			aria-label={copy.toolbar}
			className="flex w-11 shrink-0 flex-col items-center gap-1 overflow-x-clip overflow-y-auto border-r bg-background py-2"
		>
			<Flyout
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
					icon={<IconWaveSine />}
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
			<Separator />
			<RailButton
				label={toolLabel(copy.tools, MEASURE_TOOL, 'Measure')}
				side="right"
				active={activeTool === MEASURE_TOOL}
				onClick={() => onTool(MEASURE_TOOL)}
			>
				<IconRuler2 />
			</RailButton>
			<RailButton
				label={copy.zoom}
				side="right"
				active={activeTool === ZOOM_TOOL}
				onClick={() => onTool(ZOOM_TOOL)}
			>
				<IconZoomIn />
			</RailButton>
			<Separator />
			<Flyout
				label={copy.magnet}
				more={copy.magnetMore}
				icon={<IconMagnet />}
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
			<RailButton label={copy.stay} side="right" active={stay} onClick={onStay}>
				<IconPencilPlus />
			</RailButton>
			<Flyout
				label={locked ? copy.unlockAll : copy.lockAll}
				more={copy.lockMore}
				icon={locked || lockedIndicators ? <IconLock /> : <IconLockOpen />}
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
				side="right"
				active={hidden}
				onClick={onHidden}
			>
				{hidden ? <IconEyeOff /> : <IconEye />}
			</RailButton>
			<Separator />
			<RailButton label={copy.clear} side="right" disabled={!hasDrawings} onClick={onClear}>
				<IconTrash />
			</RailButton>
			<span className="mt-auto" />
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
						{favoritesShown ? <IconStarFilled /> : <IconStar />}
					</Button>
				</TooltipTrigger>
				<TooltipContent side="right">{copy.favoritesBar}</TooltipContent>
			</Tooltip>
		</nav>
	)
}
