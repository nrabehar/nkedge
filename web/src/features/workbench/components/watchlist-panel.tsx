import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'

import type { Instrument, PriceSide } from '../api/chart-api'
import { workbenchCopy } from '../copy'
import { useQuotes } from '../hooks/use-quotes'
import { openList, sortedWatch, watchedIn } from '../state/watch-state'
import type { WatchItem, WatchSort, WorkbenchState } from '../state/workbench-state'

import { PanelEmpty, SidePanel } from './side-panel'
import { SymbolSearchDialog } from './symbol-search-dialog'
import { WatchHeader } from './watch-header'
import { WatchRow } from './watch-row'

export type WatchActions = {
	select: (id: string) => void
	toggle: (item: WatchItem) => void
	member: (listId: string, item: WatchItem) => void
	move: (id: string, targetId: string) => void
	open: (listId: string | undefined) => void
	sort: (sort: WatchSort) => void
	add: (name: string) => void
	rename: (listId: string, name: string) => void
	drop: (listId: string) => void
}

type WatchlistPanelProps = {
	state: WorkbenchState
	current: WatchItem | undefined
	price: PriceSide
	actions: WatchActions
	itemOf: (instrument: Instrument) => WatchItem
	onClose: () => void
}

export const WatchlistPanel = ({
	state,
	current,
	price,
	actions,
	itemOf,
	onClose,
}: WatchlistPanelProps) => {
	const copy = workbenchCopy.watchlist
	const [finding, setFinding] = useState(false)
	const [held, setHeld] = useState<string>()
	const [target, setTarget] = useState<string>()
	const list = openList(state)
	const shown = watchedIn(state)
	const ids = shown.map((item) => item.id)
	const quotes = useQuotes(ids, price)
	const { sort } = state.watchView
	const items = sortedWatch(
		shown,
		sort,
		new Map(
			ids.flatMap((id) => {
				const quote = quotes.get(id)?.quote
				return quote ? [[id, quote] as const] : []
			}),
		),
	)
	const inside = new Set(ids)
	const change = (item: WatchItem) =>
		list ? actions.member(list.id, item) : actions.toggle(item)
	const letGo = () => {
		setHeld(undefined)
		setTarget(undefined)
	}
	const dragOf = (id: string) =>
		sort === 'mine'
			? {
					held: held === id,
					target: held !== undefined && held !== id && target === id,
					start: () => setHeld(id),
					over: () => setTarget(id),
					drop: () => {
						if (held) actions.move(held, id)
						letGo()
					},
					end: letGo,
				}
			: undefined

	return (
		<SidePanel
			title={copy.title}
			onClose={onClose}
			actions={
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={list ? copy.addTo(list.name) : copy.find}
					onClick={() => setFinding(true)}
				>
					<IconPlus />
				</Button>
			}
		>
			{(state.watchlist.length > 0 || state.watchlists.length > 0) && (
				<WatchHeader
					total={state.watchlist.length}
					lists={state.watchlists}
					open={list}
					sort={sort}
					onOpen={actions.open}
					onSort={actions.sort}
					onAdd={actions.add}
					onRename={actions.rename}
					onDelete={actions.drop}
				/>
			)}
			{items.length === 0 ? (
				<PanelEmpty
					action={
						<div className="flex flex-wrap gap-2">
							{current && (
								<Button size="sm" onClick={() => change(current)}>
									<IconPlus aria-hidden="true" />
									{list ? copy.add(current.symbol) : copy.follow(current.symbol)}
								</Button>
							)}
							<Button size="sm" variant="outline" onClick={() => setFinding(true)}>
								{copy.find}
							</Button>
						</div>
					}
				>
					{list ? copy.emptyList : copy.empty}
				</PanelEmpty>
			) : (
				<ul className="min-h-0 flex-1 overflow-y-auto">
					{items.map((item, index) => (
						<WatchRow
							key={item.id}
							item={item}
							active={item.id === state.instrumentId}
							quote={quotes.get(item.id)?.quote}
							curve={quotes.get(item.id)?.curve ?? []}
							lists={state.watchlists}
							listed={list}
							above={items[index - 1]?.id}
							below={items[index + 1]?.id}
							drag={dragOf(item.id)}
							onSelect={() => actions.select(item.id)}
							onMove={(targetId) => actions.move(item.id, targetId)}
							onMember={(listId) => actions.member(listId, item)}
							onUnfollow={() => actions.toggle(item)}
						/>
					))}
				</ul>
			)}
			<SymbolSearchDialog
				open={finding}
				onOpenChange={setFinding}
				title={list ? copy.addTo(list.name) : copy.find}
				watched={inside}
				onSelect={(instrument) => {
					if (!inside.has(instrument.id)) change(itemOf(instrument))
				}}
				onToggleWatch={(instrument) => change(itemOf(instrument))}
			/>
		</SidePanel>
	)
}
