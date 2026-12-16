import { IconGripVertical, IconX } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { findBuiltinTool, toolLabel } from '../library/builtin-tools'
import { useWorkbenchCopy } from '../locales'

import { ToolGlyph } from './tool-icons'

type FavoritesBarProps = {
	favorites: readonly string[]
	activeTool: string | undefined
	onTool: (id: string) => void
	onClose: () => void
}

export const FavoritesBar = ({ favorites, activeTool, onTool, onClose }: FavoritesBarProps) => {
	const { drawings: copy } = useWorkbenchCopy()
	const tools = favorites.flatMap((id) => {
		const found = findBuiltinTool(id)
		return found ? [found] : []
	})
	if (tools.length === 0) return null
	return (
		<div
			role="toolbar"
			aria-label={copy.favoritesBar}
			className="absolute top-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
		>
			<IconGripVertical aria-hidden className="size-4 text-muted-foreground" />
			{tools.map((tool) => {
				const label = toolLabel(copy.tools, tool.id, tool.name)
				const active = tool.id === activeTool
				return (
					<Tooltip key={tool.id}>
						<TooltipTrigger asChild>
							<Button
								variant={active ? 'secondary' : 'ghost'}
								size="icon-sm"
								aria-label={label}
								aria-pressed={active}
								onClick={() => onTool(tool.id)}
								className={cn(active && 'text-primary')}
							>
								<ToolGlyph icon={tool.icon} className="size-6" />
							</Button>
						</TooltipTrigger>
						<TooltipContent side="bottom">{label}</TooltipContent>
					</Tooltip>
				)
			})}
			<Button variant="ghost" size="icon-xs" aria-label={copy.favoritesBar} onClick={onClose}>
				<IconX />
			</Button>
		</div>
	)
}
