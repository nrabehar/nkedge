import { IconPlus, IconX } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'

import type { PriceSide } from '../api/chart-api'
import { formatPrice, priceDigits } from '../engine/format'
import { useQuotes } from '../hooks/use-quotes'
import { workbenchCopy } from '../copy'
import type { WatchItem } from '../state/workbench-state'
import { PanelEmpty, SidePanel } from './side-panel'

type WatchlistPanelProps = {
	items: readonly WatchItem[]
	activeId: string | undefined
	current: WatchItem | undefined
	price: PriceSide
	onSelect: (item: WatchItem) => void
	onRemove: (item: WatchItem) => void
	onFollow: (item: WatchItem) => void
	onFind: () => void
	onClose: () => void
}

export const WatchlistPanel = ({
	items,
	activeId,
	current,
	price,
	onSelect,
	onRemove,
	onFollow,
	onFind,
	onClose,
}: WatchlistPanelProps) => {
	const copy = workbenchCopy.watchlist
	const quotes = useQuotes(
		items.map((item) => item.id),
		price,
	)

	return (
		<SidePanel
			title={copy.title}
			onClose={onClose}
			actions={
				<Button variant="ghost" size="icon-xs" aria-label={copy.find} onClick={onFind}>
					<IconPlus />
				</Button>
			}
		>
			{items.length === 0 ? (
				<PanelEmpty
					action={
						<div className="flex flex-wrap gap-2">
							{current && (
								<Button size="sm" onClick={() => onFollow(current)}>
									<IconPlus aria-hidden="true" />
									{copy.follow(current.symbol)}
								</Button>
							)}
							<Button size="sm" variant="outline" onClick={onFind}>
								{copy.find}
							</Button>
						</div>
					}
				>
					{copy.empty}
				</PanelEmpty>
			) : (
				<ul className="min-h-0 flex-1 overflow-y-auto">
					{items.map((item) => {
						const quote = quotes.get(item.id)
						const digits = priceDigits(quote?.last)
						const trend =
							quote === undefined || quote.change === 0 ? undefined : quote.change > 0
						return (
							<li
								key={item.id}
								className={cn(
									'group flex items-center',
									item.id === activeId && 'bg-muted',
								)}
							>
								<button
									type="button"
									aria-label={`${item.symbol} ${item.name}`}
									onClick={() => onSelect(item)}
									className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-3 py-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
								>
									<InstrumentIcon instrument={item} />
									<span className="min-w-0 flex-1">
										<span className="block truncate font-data text-sm font-semibold">
											{item.symbol}
										</span>
										<span className="block truncate text-xs text-muted-foreground">
											{item.name}
										</span>
									</span>
									<span className="text-right font-data text-xs">
										<span className="block">
											{formatPrice(quote?.last, digits)}
										</span>
										<span
											className={cn(
												'block',
												trend === undefined
													? 'text-muted-foreground'
													: trend
														? 'text-up'
														: 'text-down',
											)}
										>
											{quote
												? `${quote.percent > 0 ? '+' : ''}${quote.percent.toFixed(2)}%`
												: '—'}
										</span>
									</span>
								</button>
								<Button
									variant="ghost"
									size="icon-xs"
									aria-label={copy.remove}
									onClick={() => onRemove(item)}
									className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
								>
									<IconX />
								</Button>
							</li>
						)
					})}
				</ul>
			)}
		</SidePanel>
	)
}
