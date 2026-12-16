import { IconX } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import { unrealized } from '../engine/paper'
import { formatMoney, formatSigned, formatStamp, trend } from '../engine/format-stats'
import { useWorkbenchCopy } from '../locales'
import type { PaperAccount } from '../state/paper-schema'

type Prices = ReadonlyMap<string, number>

const Head = ({ labels }: { labels: readonly string[] }) => (
	<thead className="sticky top-0 bg-card text-xs text-muted-foreground">
		<tr>
			{labels.map((label) => (
				<th key={label} className="px-3 py-1.5 text-left font-normal">
					{label}
				</th>
			))}
		</tr>
	</thead>
)

const sideClass = (side: 'buy' | 'sell') => (side === 'buy' ? 'text-up' : 'text-down')

export const PositionsTable = ({
	account,
	prices,
	onClose,
}: {
	account: PaperAccount
	prices: Prices
	onClose: (id: string) => void
}) => {
	const { paper: copy } = useWorkbenchCopy()
	if (account.positions.length === 0) {
		return <p className="p-4 text-sm text-muted-foreground">{copy.noPositions}</p>
	}
	return (
		<table className="w-full font-mono text-sm">
			<Head labels={copy.columns.position} />
			<tbody>
				{account.positions.map((item) => {
					const last = prices.get(item.instrumentId) ?? item.entry
					const result = unrealized(item, last)
					return (
						<tr key={item.id} className="border-t">
							<td className="px-3 py-1">{item.symbol}</td>
							<td className={cn('px-3 py-1', sideClass(item.side))}>
								{copy.side[item.side]}
							</td>
							<td className="px-3 py-1">{item.qty}</td>
							<td className="px-3 py-1">{item.entry.toFixed(5)}</td>
							<td className="px-3 py-1">{last.toFixed(5)}</td>
							<td className="px-3 py-1">{item.stop?.toFixed(5) ?? '—'}</td>
							<td className="px-3 py-1">{item.target?.toFixed(5) ?? '—'}</td>
							<td className={cn('px-3 py-1', trend(result))}>
								{formatSigned(result)}
							</td>
							<td className="px-3 py-1">
								<Button
									variant="ghost"
									size="icon-xs"
									aria-label={copy.closePosition(item.symbol)}
									onClick={() => onClose(item.id)}
								>
									<IconX />
								</Button>
							</td>
						</tr>
					)
				})}
			</tbody>
		</table>
	)
}

export const OrdersTable = ({
	account,
	onCancel,
}: {
	account: PaperAccount
	onCancel: (id: string) => void
}) => {
	const { paper: copy } = useWorkbenchCopy()
	if (account.orders.length === 0) {
		return <p className="p-4 text-sm text-muted-foreground">{copy.noOrders}</p>
	}
	return (
		<table className="w-full font-mono text-sm">
			<Head labels={copy.columns.order} />
			<tbody>
				{account.orders.map((item) => (
					<tr key={item.id} className="border-t">
						<td className="px-3 py-1">{item.symbol}</td>
						<td className={cn('px-3 py-1', sideClass(item.side))}>
							{copy.side[item.side]}
						</td>
						<td className="px-3 py-1">
							{item.kind === 'limit' ? copy.ticket.limit : copy.ticket.stopOrder}
						</td>
						<td className="px-3 py-1">{item.qty}</td>
						<td className="px-3 py-1">{item.price.toFixed(5)}</td>
						<td className="px-3 py-1">
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={copy.cancelOrder(item.symbol)}
								onClick={() => onCancel(item.id)}
							>
								<IconX />
							</Button>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	)
}

export const HistoryTable = ({ account }: { account: PaperAccount }) => {
	const { paper: copy } = useWorkbenchCopy()
	if (account.history.length === 0) {
		return <p className="p-4 text-sm text-muted-foreground">{copy.noHistory}</p>
	}
	return (
		<table className="w-full font-mono text-sm">
			<Head labels={copy.columns.history} />
			<tbody>
				{account.history.toReversed().map((item) => {
					const result = item.pnl - item.commission
					return (
						<tr key={item.id} className="border-t">
							<td className="px-3 py-1">{item.symbol}</td>
							<td className={cn('px-3 py-1', sideClass(item.side))}>
								{copy.side[item.side]}
							</td>
							<td className="px-3 py-1">{item.qty}</td>
							<td className="px-3 py-1">{item.entry.toFixed(5)}</td>
							<td className="px-3 py-1">{item.exit.toFixed(5)}</td>
							<td className="px-3 py-1">{formatStamp(item.closedAt * 1000)}</td>
							<td className="px-3 py-1">{copy.reasons[item.reason]}</td>
							<td className="px-3 py-1">{formatMoney(item.commission)}</td>
							<td className={cn('px-3 py-1', trend(result))}>
								{formatSigned(result)}
							</td>
						</tr>
					)
				})}
			</tbody>
		</table>
	)
}
