import {
	IconLayoutBoard,
	IconLayoutColumns,
	IconLayoutGrid,
	IconLayoutRows,
	IconSquare,
} from '@tabler/icons-react'
import type { TablerIcon } from '@tabler/icons-react'

import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { useWorkbenchCopy } from '../locales'
import { LAYOUTS } from '../state/workbench-state'
import type { LayoutId, WorkbenchState } from '../state/workbench-state'

const ICONS: Record<LayoutId, TablerIcon> = {
	single: IconSquare,
	cols2: IconLayoutColumns,
	rows2: IconLayoutRows,
	grid4: IconLayoutGrid,
}

type LayoutMenuProps = {
	layout: LayoutId
	sync: WorkbenchState['sync']
	onLayout: (layout: LayoutId) => void
	onSync: (key: keyof WorkbenchState['sync'], value: boolean) => void
}

export const LayoutMenu = ({ layout, sync, onLayout, onSync }: LayoutMenuProps) => {
	const { layout: copy } = useWorkbenchCopy()
	return (
		<DropdownMenu>
			<Tooltip>
				<TooltipTrigger asChild>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="icon" aria-label={copy.title}>
							<IconLayoutBoard />
						</Button>
					</DropdownMenuTrigger>
				</TooltipTrigger>
				<TooltipContent>{copy.title}</TooltipContent>
			</Tooltip>
			<DropdownMenuContent align="end" className="w-64">
				<DropdownMenuLabel>{copy.title}</DropdownMenuLabel>
				<DropdownMenuRadioGroup
					value={layout}
					onValueChange={(id) => {
						const next = LAYOUTS.find((item) => item === id)
						if (next) onLayout(next)
					}}
				>
					{LAYOUTS.map((id) => {
						const Icon = ICONS[id]
						return (
							<DropdownMenuRadioItem key={id} value={id} className="gap-2">
								<Icon className="size-4" /> {copy[id]}
							</DropdownMenuRadioItem>
						)
					})}
				</DropdownMenuRadioGroup>
				<DropdownMenuSeparator />
				<DropdownMenuCheckboxItem
					checked={sync.symbol}
					onCheckedChange={(value) => onSync('symbol', value)}
				>
					{copy.syncSymbol}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem
					checked={sync.interval}
					onCheckedChange={(value) => onSync('interval', value)}
				>
					{copy.syncInterval}
				</DropdownMenuCheckboxItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
