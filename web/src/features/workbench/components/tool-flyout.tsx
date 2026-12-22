import { NkChevronLeft, NkChevronRight, NkStar, NkStarFilled } from '@/shared/icons'
import { useState } from 'react'

import { cn } from '$/cn'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

import { toolShortcutKeys } from '../engine/shortcuts'
import { useLanguage } from '@/shared/i18n'
import { useCatalog } from '../library/catalog'
import { categoryLabel } from '../library/script-library'
import { builtinTools, toolLabel } from '../library/builtin-tools'
import type { BuiltinTool, ToolbarButton } from '../library/builtin-tools'
import { useWorkbenchCopy } from '../locales'

import { RailButton } from './rail-button'
import { TOOL_ICONS } from './tool-icons'

export const Flyout = ({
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
			<RailButton label={label} side="right" keys={keys} active={active} onClick={onMain}>
				{icon}
			</RailButton>
			<DropdownMenu open={open} onOpenChange={setOpen}>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						aria-label={`${label} · ${more}`}
						className={cn(
							'absolute top-1/2 -right-1.5 flex h-7 w-3 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm bg-muted text-muted-foreground opacity-0 outline-none group-hover/flyout:opacity-100 hover:text-foreground focus-visible:opacity-100',
							open && 'opacity-100',
						)}
					>
						{open ? (
							<NkChevronLeft className="size-3" />
						) : (
							<NkChevronRight className="size-3" />
						)}
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					side="right"
					align="start"
					sideOffset={10}
					className="max-h-[calc(100dvh-4rem)] w-64"
				>
					{children}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	)
}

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
	const Icon = TOOL_ICONS[tool.icon]
	const keys = toolShortcutKeys(tool.id)
	return (
		<DropdownMenuItem onSelect={onPick} className="group">
			<Icon />
			<span className="flex-1 truncate">{toolLabel(copy.tools, tool.id, tool.name)}</span>
			{keys && <DropdownMenuShortcut>{keys.join('+')}</DropdownMenuShortcut>}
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
					'flex size-5 cursor-pointer items-center justify-center rounded-sm outline-none hover:text-warning focus-visible:opacity-100',
					favorite
						? 'text-warning'
						: 'text-muted-foreground opacity-0 group-hover:opacity-100',
				)}
			>
				{favorite ? <NkStarFilled className="size-4" /> : <NkStar className="size-4" />}
			</button>
		</DropdownMenuItem>
	)
}

const TOOL_KINDS = ['tool']

const toolsOf = (button: ToolbarButton): BuiltinTool[] =>
	builtinTools().filter((tool) => button.sections.includes(tool.group))

export const ToolsButton = ({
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
	useCatalog()
	const { current: language } = useLanguage()
	const { drawings: copy } = useWorkbenchCopy()
	const [last, setLast] = useState<string>()
	const tools = toolsOf(button)
	const current = tools.find((tool) => tool.id === activeTool)
	const shown = current ?? tools.find((tool) => tool.id === last) ?? tools[0]
	const Icon = TOOL_ICONS[shown?.icon ?? 'trend']
	const pick = (id: string) => {
		setLast(id)
		onTool(id)
	}
	return (
		<Flyout
			label={shown ? toolLabel(copy.tools, shown.id, shown.name) : copy.buttons[button.id]}
			keys={shown ? toolShortcutKeys(shown.id) : undefined}
			more={copy.buttons[button.id]}
			icon={<Icon />}
			active={current !== undefined}
			onMain={() => shown && pick(shown.id)}
		>
			{button.sections.map((section, index) => {
				const members = tools.filter((tool) => tool.group === section)
				if (members.length === 0) return null
				return (
					<div key={section}>
						{index > 0 && <DropdownMenuSeparator />}
						<DropdownMenuLabel>
							{categoryLabel(copy.groups, section, language, TOOL_KINDS)}
						</DropdownMenuLabel>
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
