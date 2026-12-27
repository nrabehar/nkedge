import {
	IconLayoutBoard,
	IconLayoutColumns,
	IconLayoutGrid,
	IconLayoutRows,
	IconSquare,
	IconTrash,
} from '@tabler/icons-react'
import type { TablerIcon } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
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
import { Input } from '@ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { workbenchCopy } from '../copy'
import { LAYOUTS } from '../state/workbench-state'
import type { LayoutId, SavedLayout, WorkbenchState } from '../state/workbench-state'

const ICONS: Record<LayoutId, TablerIcon> = {
	single: IconSquare,
	cols2: IconLayoutColumns,
	rows2: IconLayoutRows,
	cols3: IconLayoutColumns,
	rows3: IconLayoutRows,
	grid4: IconLayoutGrid,
	grid6: IconLayoutGrid,
	grid8: IconLayoutGrid,
}

type LayoutMenuProps = {
	layout: LayoutId
	sync: WorkbenchState['sync']
	saved: readonly SavedLayout[]
	onLayout: (layout: LayoutId) => void
	onSync: (key: keyof WorkbenchState['sync'], value: boolean) => void
	onSave: (name: string) => void
	onApply: (id: string) => void
	onRemove: (id: string) => void
}

export const LayoutMenu = ({
	layout,
	sync,
	saved,
	onLayout,
	onSync,
	onSave,
	onApply,
	onRemove,
}: LayoutMenuProps) => {
	const copy = workbenchCopy.layout
	const [naming, setNaming] = useState(false)
	const [name, setName] = useState('')

	const submit = () => {
		if (name.trim() === '') return
		onSave(name)
		setName('')
		setNaming(false)
	}

	return (
		<>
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
					<DropdownMenuLabel>{copy.together}</DropdownMenuLabel>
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
					<DropdownMenuCheckboxItem
						checked={sync.cursor}
						onCheckedChange={(value) => onSync('cursor', value)}
					>
						{copy.syncCursor}
					</DropdownMenuCheckboxItem>
					<DropdownMenuCheckboxItem
						checked={sync.indicators}
						onCheckedChange={(value) => onSync('indicators', value)}
					>
						{copy.syncIndicators}
					</DropdownMenuCheckboxItem>
					<DropdownMenuCheckboxItem
						checked={sync.drawings}
						onCheckedChange={(value) => onSync('drawings', value)}
					>
						{copy.syncDrawings}
					</DropdownMenuCheckboxItem>
					<DropdownMenuSeparator />
					<DropdownMenuLabel>{copy.saved}</DropdownMenuLabel>
					{saved.length === 0 && (
						<p className="px-2 py-1.5 text-xs text-muted-foreground">{copy.noSaved}</p>
					)}
					{saved.map((item) => (
						<div key={item.id} className="flex items-center">
							<DropdownMenuItem className="flex-1" onSelect={() => onApply(item.id)}>
								{item.name}
							</DropdownMenuItem>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={copy.remove(item.name)}
								onClick={() => onRemove(item.id)}
							>
								<IconTrash />
							</Button>
						</div>
					))}
					<DropdownMenuItem onSelect={() => setNaming(true)}>
						{copy.save}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Dialog open={naming} onOpenChange={setNaming}>
				<DialogContent closeLabel={copy.close} className="w-[min(24rem,calc(100vw-2rem))]">
					<DialogTitle>{copy.save}</DialogTitle>
					<DialogDescription>{copy.saveDescription}</DialogDescription>
					<form
						className="flex flex-col gap-3"
						onSubmit={(event) => {
							event.preventDefault()
							submit()
						}}
					>
						<Input
							value={name}
							onChange={(event) => setName(event.target.value)}
							placeholder={copy.placeholder}
							aria-label={copy.placeholder}
						/>
						<Button type="submit" disabled={name.trim() === ''}>
							{copy.confirm}
						</Button>
					</form>
				</DialogContent>
			</Dialog>
		</>
	)
}
