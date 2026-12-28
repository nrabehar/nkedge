import { IconStar, IconStarFilled } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Input } from '@ui/input'

import type { Instrument } from '../api/chart-api'
import {
	type InstrumentCategory,
	INSTRUMENT_CATEGORIES,
	filterByCategory,
} from '../engine/instrument-category'
import { useDebounced } from '$/use-debounced'
import { useInstrumentSearch } from '../hooks/use-instruments'
import { workbenchCopy } from '../copy'

type SymbolSearchDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	title?: string
	watched: ReadonlySet<string>
	onSelect: (instrument: Instrument) => void
	onToggleWatch: (instrument: Instrument) => void
}

export const SymbolSearchDialog = ({
	open,
	onOpenChange,
	title,
	watched,
	onSelect,
	onToggleWatch,
}: SymbolSearchDialogProps) => {
	const copy = workbenchCopy.symbolSearch
	const [query, setQuery] = useState('')
	const search = useInstrumentSearch(useDebounced(query, 200))
	const [category, setCategory] = useState<InstrumentCategory>('all')
	const items = filterByCategory(search.data ?? [], category)

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent closeLabel={copy.title} className="h-[32rem]">
				<DialogTitle>{title ?? copy.title}</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<Input
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={copy.placeholder}
					aria-label={copy.title}
				/>
				<fieldset className="flex flex-wrap gap-1.5">
					<legend className="sr-only">{copy.categoriesLabel}</legend>
					{INSTRUMENT_CATEGORIES.map((id) => (
						<Button
							key={id}
							variant={category === id ? 'secondary' : 'ghost'}
							size="sm"
							aria-pressed={category === id}
							onClick={() => setCategory(id)}
							className="rounded-full"
						>
							{copy.categories[id]}
						</Button>
					))}
				</fieldset>
				<ul className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
					{items.map((item) => {
						const isWatched = watched.has(item.id)
						return (
							<li key={item.id} className="flex min-w-0 items-center gap-1">
								<button
									type="button"
									onClick={() => {
										onSelect(item)
										onOpenChange(false)
									}}
									className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
								>
									<InstrumentIcon instrument={item} />
									<span className="w-24 shrink-0 font-data text-sm font-semibold">
										{item.symbol}
									</span>
									<span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
										{item.name}
									</span>
									<span className="shrink-0 text-xs text-muted-foreground max-sm:hidden">
										{item.type}
									</span>
									<span className="shrink-0 text-xs text-muted-foreground max-sm:hidden">
										{item.source}
									</span>
								</button>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-pressed={isWatched}
									aria-label={
										isWatched ? copy.removeFromWatchlist : copy.addToWatchlist
									}
									onClick={() => onToggleWatch(item)}
									className={cn(isWatched && 'text-warning')}
								>
									{isWatched ? <IconStarFilled /> : <IconStar />}
								</Button>
							</li>
						)
					})}
					{search.isPending && (
						<li className="px-2 py-6 text-center text-sm text-muted-foreground">
							{copy.loading}
						</li>
					)}
					{search.isError && (
						<li className="px-2 py-6 text-center text-sm text-destructive">
							{copy.error}
						</li>
					)}
					{search.isSuccess && items.length === 0 && (
						<li className="px-2 py-6 text-center text-sm text-muted-foreground">
							{copy.empty}
						</li>
					)}
				</ul>
			</DialogContent>
		</Dialog>
	)
}
