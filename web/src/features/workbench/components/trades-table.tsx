import { useState } from 'react'
import type { OpenTrade, Trade } from '@nkedge/script'

import { cn } from '$/cn'

import { formatPrice } from '../engine/format'
import {
	formatMoney,
	formatQuantity,
	formatSigned,
	formatSignedPercent,
	formatStamp,
	trend,
} from '../engine/format-stats'
import { useWorkbenchCopy } from '../locales'

type TradesTableProps = {
	trades: readonly Trade[]
	openTrades: readonly OpenTrade[]
	digits: number
	onFocus: (time: number) => void
}

const Head = ({ children, right = false }: { children: string; right?: boolean }) => (
	<th
		scope="col"
		className={cn(
			'sticky top-0 bg-card px-3 py-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground',
			right ? 'text-right' : 'text-left',
		)}
	>
		{children}
	</th>
)

export const TradesTable = ({ trades, openTrades, digits, onFocus }: TradesTableProps) => {
	const { tester: copy } = useWorkbenchCopy()
	const [newestFirst, setNewestFirst] = useState(true)
	const closed = newestFirst ? trades.toReversed() : trades
	const price = (value: number) => formatPrice(value, digits)

	if (trades.length === 0 && openTrades.length === 0) {
		return <p className="p-4 text-sm text-muted-foreground">{copy.noTrades}</p>
	}

	return (
		<div className="min-h-0 flex-1 overflow-auto">
			<table className="w-full border-collapse text-sm">
				<thead>
					<tr>
						<th scope="col" className="sticky top-0 bg-card px-3 py-1.5 text-left">
							<button
								type="button"
								onClick={() => setNewestFirst((value) => !value)}
								aria-pressed={newestFirst}
								title={copy.sort}
								className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
							>
								{copy.columns.number} {newestFirst ? '↓' : '↑'}
							</button>
						</th>
						<Head>{copy.columns.type}</Head>
						<Head>{copy.columns.signal}</Head>
						<Head>{copy.columns.entry}</Head>
						<Head right>{copy.columns.price}</Head>
						<Head>{copy.columns.exit}</Head>
						<Head right>{copy.columns.price}</Head>
						<Head right>{copy.columns.quantity}</Head>
						<Head right>{copy.columns.profit}</Head>
						<Head right>{copy.columns.runUp}</Head>
						<Head right>{copy.columns.drawdown}</Head>
						<Head right>{copy.columns.bars}</Head>
					</tr>
				</thead>
				<tbody className="tabular-nums">
					{openTrades.map((trade) => (
						<tr
							key={`open-${trade.id}`}
							className="border-b border-border/50 bg-muted/30"
						>
							<td className="px-3 py-1">{copy.reasons.open}</td>
							<td className="px-3 py-1">{copy.side[trade.side]}</td>
							<td className="px-3 py-1">{trade.label}</td>
							<td className="px-3 py-1 whitespace-nowrap">
								{formatStamp(trade.entryTime)}
							</td>
							<td className="px-3 py-1 text-right">{price(trade.entryPrice)}</td>
							<td className="px-3 py-1 text-muted-foreground">{copy.reasons.open}</td>
							<td className="px-3 py-1 text-right text-muted-foreground">—</td>
							<td className="px-3 py-1 text-right">{formatQuantity(trade.qty)}</td>
							<td className={cn('px-3 py-1 text-right', trend(trade.unrealized))}>
								{formatSigned(trade.unrealized)}
							</td>
							<td className="px-3 py-1 text-right">{formatMoney(trade.runUp)}</td>
							<td className="px-3 py-1 text-right">{formatMoney(trade.drawdown)}</td>
							<td className="px-3 py-1 text-right text-muted-foreground">—</td>
						</tr>
					))}
					{closed.map((trade) => (
						<tr key={trade.id} className="border-b border-border/50">
							<td className="px-3 py-1">
								<button
									type="button"
									aria-label={copy.focus(trade.id)}
									onClick={() => onFocus(trade.entryTime / 1000)}
									className="cursor-pointer underline-offset-2 hover:underline focus-visible:underline"
								>
									{trade.id}
								</button>
							</td>
							<td className="px-3 py-1">{copy.side[trade.side]}</td>
							<td className="px-3 py-1">{trade.label}</td>
							<td className="px-3 py-1 whitespace-nowrap">
								{formatStamp(trade.entryTime)}
							</td>
							<td className="px-3 py-1 text-right">{price(trade.entryPrice)}</td>
							<td className="px-3 py-1 whitespace-nowrap">
								{formatStamp(trade.exitTime)}
								<span className="ml-2 text-xs text-muted-foreground">
									{copy.reasons[trade.exitReason]}
								</span>
							</td>
							<td className="px-3 py-1 text-right">{price(trade.exitPrice)}</td>
							<td className="px-3 py-1 text-right">{formatQuantity(trade.qty)}</td>
							<td className={cn('px-3 py-1 text-right', trend(trade.pnl))}>
								{formatSigned(trade.pnl)}
								<span className="ml-2 text-xs">
									{formatSignedPercent(trade.pnlPercent)}
								</span>
							</td>
							<td className="px-3 py-1 text-right">{formatMoney(trade.runUp)}</td>
							<td className="px-3 py-1 text-right">{formatMoney(trade.drawdown)}</td>
							<td className="px-3 py-1 text-right">{trade.bars}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	)
}
