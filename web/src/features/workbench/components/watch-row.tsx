import {
	IconArrowDown,
	IconArrowUp,
	IconDots,
	IconListDetails,
	IconStarOff,
	IconX,
} from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { InstrumentIcon } from '@ui/instrument-icon'

import { workbenchCopy } from '../copy'
import type { Quote } from '../engine/day-quote'
import { formatPrice, priceDigits } from '../engine/format'
import type { WatchItem, WatchList } from '../state/workbench-state'

import { PriceCurve } from './price-curve'

export type RowDrag = {
	held: boolean
	target: boolean
	start: () => void
	over: () => void
	drop: () => void
	end: () => void
}

type Props = {
	item: WatchItem
	active: boolean
	quote: Quote | undefined
	curve: readonly number[]
	lists: readonly WatchList[]
	listed: WatchList | undefined
	above: string | undefined
	below: string | undefined
	drag: RowDrag | undefined
	onSelect: () => void
	onMove: (targetId: string) => void
	onMember: (listId: string) => void
	onUnfollow: () => void
}

const toneOf = (change: number | undefined): string => {
	if (!change) return 'text-muted-foreground'
	return change > 0 ? 'text-up' : 'text-down'
}

const percentText = (quote: Quote | undefined): string =>
	quote ? `${quote.percent > 0 ? '+' : ''}${quote.percent.toFixed(2)}%` : '—'

export const WatchRow = ({
	item,
	active,
	quote,
	curve,
	lists,
	listed,
	above,
	below,
	drag,
	onSelect,
	onMove,
	onMember,
	onUnfollow,
}: Props) => {
	const copy = workbenchCopy.watchlist
	const tone = toneOf(quote?.change)
	return (
		<li
			className={cn(
				'group flex items-center',
				active && 'bg-muted',
				drag?.held && 'opacity-50',
				drag?.target && 'ring-1 ring-ring ring-inset',
			)}
		>
			<button
				type="button"
				aria-label={copy.open(item.symbol, item.name, percentText(quote))}
				aria-current={active}
				onClick={onSelect}
				draggable={drag !== undefined}
				onDragStart={(event) => {
					event.dataTransfer.effectAllowed = 'move'
					event.dataTransfer.setData('text/plain', item.symbol)
					drag?.start()
				}}
				onDragOver={(event) => {
					if (!drag) return
					event.preventDefault()
					drag.over()
				}}
				onDrop={(event) => {
					event.preventDefault()
					drag?.drop()
				}}
				onDragEnd={() => drag?.end()}
				className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-2 pl-3 text-left outline-none hover:bg-muted focus-visible:bg-muted"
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
				<PriceCurve values={curve} className="text-muted-foreground" />
				<span className="min-w-14 text-right font-data text-xs tabular-nums">
					<span className="block">
						{formatPrice(quote?.last, priceDigits(quote?.last))}
					</span>
					<span className={cn('block', tone)}>{percentText(quote)}</span>
				</span>
			</button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={copy.more(item.symbol)}
						className="mx-0.5 text-muted-foreground"
					>
						<IconDots />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-56">
					{drag && (
						<>
							<DropdownMenuItem
								disabled={above === undefined}
								onSelect={() => above && onMove(above)}
							>
								<IconArrowUp /> {copy.moveUp}
							</DropdownMenuItem>
							<DropdownMenuItem
								disabled={below === undefined}
								onSelect={() => below && onMove(below)}
							>
								<IconArrowDown /> {copy.moveDown}
							</DropdownMenuItem>
							<DropdownMenuSeparator />
						</>
					)}
					{lists.length > 0 && (
						<DropdownMenuSub>
							<DropdownMenuSubTrigger>
								<IconListDetails /> {copy.lists}
							</DropdownMenuSubTrigger>
							<DropdownMenuSubContent className="max-w-56">
								{lists.map((list) => (
									<DropdownMenuCheckboxItem
										key={list.id}
										checked={list.members.includes(item.id)}
										onCheckedChange={() => onMember(list.id)}
									>
										<span className="truncate">{list.name}</span>
									</DropdownMenuCheckboxItem>
								))}
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					)}
					{listed && (
						<DropdownMenuItem onSelect={() => onMember(listed.id)}>
							<IconX /> {copy.takeOut}
						</DropdownMenuItem>
					)}
					<DropdownMenuItem onSelect={onUnfollow}>
						<IconStarOff /> {copy.remove}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</li>
	)
}
