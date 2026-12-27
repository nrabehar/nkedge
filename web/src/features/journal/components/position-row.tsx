import { IconPencil } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { formatRelative } from '#/auth'

import type { JournalPosition } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatPrice, formatSize, toneOf } from '../engine/format'
import { priceOf } from '../engine/position-live'
import { PositionLadder } from './position-ladder'
import { PositionNotes, TouchedNotice } from './position-notes'

const copy = journalCopy.positions

type PositionRowProps = {
	position: JournalPosition
	now: number
	managed: boolean
	onOpen: () => void
	onEdit: () => void
	onClose: () => void
}

export const PositionRow = ({
	position,
	now,
	managed,
	onOpen,
	onEdit,
	onClose,
}: PositionRowProps) => {
	const price = priceOf(position)
	const size =
		position.remaining < position.size
			? copy.remaining(formatSize(position.remaining), formatSize(position.size))
			: formatSize(position.size)
	return (
		<li className="flex flex-col gap-3 py-5 first:pt-3">
			<div className="grid items-start gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[10rem_minmax(0,1fr)_11rem_auto]">
				<div className="flex min-w-0 flex-col items-start gap-0.5">
					<button
						type="button"
						aria-label={copy.details(position.symbol)}
						onClick={onOpen}
						className="cursor-pointer rounded-sm text-left text-base font-semibold break-words underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
					>
						{position.symbol}
					</button>
					<span className="text-sm">
						<span className={position.side === 'long' ? 'text-up' : 'text-down'}>
							{journalCopy.side[position.side]}
						</span>{' '}
						<span className="font-data tabular-nums">{size}</span>
					</span>
					<span className="text-xs text-muted-foreground">
						{formatRelative(new Date(position.entryAt), now)}
						{position.signal && `, ${position.signal.model}`}
					</span>
				</div>
				<div className="order-last min-w-0 sm:col-span-2 lg:order-none lg:col-span-1">
					<PositionLadder position={position} />
				</div>
				<div className="flex flex-col sm:items-end sm:text-right">
					<span
						className={cn(
							'font-data text-xl font-medium tracking-tight whitespace-nowrap',
							toneOf(position.openResult),
						)}
					>
						{position.openResult === null
							? journalCopy.none
							: formatMoney(position.openResult, position.currency, { signed: true })}
					</span>
					<span className="text-xs text-muted-foreground tabular-nums">
						{copy.entry} {formatPrice(position.entryPrice)}
					</span>
					{price !== null && (
						<span className="text-xs text-muted-foreground tabular-nums">
							{copy.price} {formatPrice(price, position.entryPrice)}
						</span>
					)}
				</div>
				{managed && (
					<div className="flex gap-1.5 sm:col-span-2 lg:col-span-1">
						<Button size="sm" variant="outline" onClick={onClose}>
							{copy.close}
						</Button>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={`${copy.edit} ${position.symbol}`}
							title={copy.edit}
							onClick={onEdit}
						>
							<IconPencil />
						</Button>
					</div>
				)}
			</div>
			<TouchedNotice position={position} now={now} />
			<PositionNotes position={position} now={now} />
		</li>
	)
}
