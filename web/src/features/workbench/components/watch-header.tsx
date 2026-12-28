import {
	IconArrowsSort,
	IconChevronDown,
	IconPencil,
	IconPlaylistAdd,
	IconTrash,
} from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

import { workbenchCopy } from '../copy'
import { WATCH_SORTS } from '../state/workbench-state'
import type { WatchList, WatchSort } from '../state/workbench-state'

import { ListNameDialog } from './list-name-dialog'

const EVERY = 'every'

type Props = {
	total: number
	lists: readonly WatchList[]
	open: WatchList | undefined
	sort: WatchSort
	onOpen: (id: string | undefined) => void
	onSort: (sort: WatchSort) => void
	onAdd: (name: string) => void
	onRename: (id: string, name: string) => void
	onDelete: (id: string) => void
}

export const WatchHeader = ({
	total,
	lists,
	open,
	sort,
	onOpen,
	onSort,
	onAdd,
	onRename,
	onDelete,
}: Props) => {
	const copy = workbenchCopy.watchlist
	const [naming, setNaming] = useState<'new' | 'rename'>()
	return (
		<div className="flex items-center gap-1 border-b px-2 py-1">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="sm" className="min-w-0 justify-start">
						<span className="truncate">{open?.name ?? copy.every}</span>
						<IconChevronDown className="text-muted-foreground" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-60">
					<DropdownMenuRadioGroup
						value={open?.id ?? EVERY}
						onValueChange={(id) => onOpen(id === EVERY ? undefined : id)}
					>
						<DropdownMenuRadioItem value={EVERY}>
							<span className="flex-1">{copy.every}</span>
							<span className="font-data text-xs text-muted-foreground">{total}</span>
						</DropdownMenuRadioItem>
						{lists.map((list) => (
							<DropdownMenuRadioItem key={list.id} value={list.id}>
								<span className="min-w-0 flex-1 truncate">{list.name}</span>
								<span className="font-data text-xs text-muted-foreground">
									{list.members.length}
								</span>
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
					<DropdownMenuSeparator />
					<DropdownMenuItem onSelect={() => setNaming('new')}>
						<IconPlaylistAdd /> {copy.newList}
					</DropdownMenuItem>
					{open && (
						<>
							<DropdownMenuItem onSelect={() => setNaming('rename')}>
								<IconPencil /> {copy.rename}
							</DropdownMenuItem>
							<DropdownMenuItem
								variant="destructive"
								onSelect={() => onDelete(open.id)}
							>
								<IconTrash /> {copy.deleteList}
							</DropdownMenuItem>
						</>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="sm"
						aria-label={copy.sortedBy(copy.sorts[sort])}
						className="ml-auto shrink-0 text-muted-foreground"
					>
						<IconArrowsSort />
						{copy.sorts[sort]}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-48">
					<DropdownMenuLabel>{copy.sort}</DropdownMenuLabel>
					<DropdownMenuRadioGroup
						value={sort}
						onValueChange={(id) => {
							const next = WATCH_SORTS.find((item) => item === id)
							if (next) onSort(next)
						}}
					>
						{WATCH_SORTS.map((id) => (
							<DropdownMenuRadioItem key={id} value={id}>
								{copy.sorts[id]}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
			{naming && (
				<ListNameDialog
					name={naming === 'rename' ? open?.name : undefined}
					taken={[copy.every, ...lists.map((list) => list.name)]}
					onSave={(name) => {
						if (naming === 'new') onAdd(name)
						else if (open) onRename(open.id, name)
					}}
					onClose={() => setNaming(undefined)}
				/>
			)}
		</div>
	)
}
