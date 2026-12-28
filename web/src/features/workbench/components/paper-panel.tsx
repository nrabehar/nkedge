import { IconX } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import { equity, floating, freeMargin, marginUsed, suggestedQuantity } from '../engine/paper'
import type { Rejection } from '../engine/paper'
import { formatMoney, formatSigned, trend } from '../engine/format-stats'
import { workbenchCopy } from '../copy'
import type { Ticket } from '../page/use-paper-actions'
import type { PaperAccount, PaperSettings } from '../state/paper-schema'
import { useChartSettings } from '../state/chart-settings-store'
import { useTicketIntent } from '../state/ticket-store'

import { PaperPortfolio } from './paper-portfolio'
import { PaperSettingsForm } from './paper-settings'
import { PaperTicket } from './paper-ticket'
import { HistoryTable, OrdersTable, PositionsTable } from './paper-tables'

const TABS = ['trade', 'positions', 'orders', 'history', 'portfolio', 'settings'] as const
type Tab = (typeof TABS)[number]

type PaperPanelProps = {
	account: PaperAccount
	note: string | undefined
	prices: ReadonlyMap<string, number>
	symbol: string | undefined
	last: number | undefined
	rejection: Rejection | undefined
	onSubmit: (ticket: Ticket) => void
	onClosePosition: (id: string) => void
	onCancelOrder: (id: string) => void
	onConfigure: (settings: PaperSettings) => void
	onReset: () => void
	onClose: () => void
}

const Figure = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
	<div className="flex flex-col">
		<span className="text-xs text-muted-foreground">{label}</span>
		<span className={cn('font-data text-sm', tone)}>{value}</span>
	</div>
)

export const PaperPanel = ({
	account,
	note,
	prices,
	symbol,
	last,
	rejection,
	onSubmit,
	onClosePosition,
	onCancelOrder,
	onConfigure,
	onReset,
	onClose,
}: PaperPanelProps) => {
	const copy = workbenchCopy.paper
	const [tab, setTab] = useState<Tab>('trade')
	const intent = useTicketIntent()
	const share = useChartSettings().trading.orderShare
	const [answered, setAnswered] = useState(intent)
	if (intent !== answered) {
		setAnswered(intent)
		setTab('trade')
	}
	const [shown, setShown] = useState<{ symbol: string | undefined; stale: typeof intent }>({
		symbol,
		stale: undefined,
	})
	if (shown.symbol !== symbol) setShown({ symbol, stale: intent })
	const open = floating(account, prices)
	const locked =
		account.positions.length > 0 || account.orders.length > 0 || account.history.length > 0

	return (
		<section
			aria-label={copy.title}
			className={cn(
				'flex shrink-0 flex-col border-t bg-card text-card-foreground',
				tab === 'trade' ? 'max-h-80' : 'h-80',
			)}
		>
			<header className="flex flex-wrap items-center gap-4 border-b px-3 py-1.5 max-md:gap-y-2">
				<h2 className="text-sm font-medium max-md:-order-2">{copy.title}</h2>
				<Figure label={copy.account.equity} value={formatMoney(equity(account, prices))} />
				<Figure label={copy.account.balance} value={formatMoney(account.balance)} />
				<Figure
					label={copy.account.floating}
					value={formatSigned(open)}
					tone={trend(open)}
				/>
				<Figure label={copy.account.margin} value={formatMoney(marginUsed(account))} />
				<Figure
					label={copy.account.free}
					value={formatMoney(freeMargin(account, prices))}
				/>
				<span className="text-xs text-muted-foreground">{account.settings.currency}</span>
				<div
					role="tablist"
					className="no-scrollbar relative ml-2 flex gap-1 max-md:ml-0 max-md:w-full max-md:overflow-x-auto max-md:*:shrink-0"
				>
					{TABS.map((id) => (
						<button
							key={id}
							type="button"
							role="tab"
							aria-selected={tab === id}
							onClick={() => setTab(id)}
							className={cn(
								'cursor-pointer rounded-md px-2.5 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
								tab === id
									? 'bg-muted text-foreground'
									: 'text-muted-foreground hover:text-foreground',
							)}
						>
							{copy.tabs[id]}
						</button>
					))}
				</div>
				<Button
					variant="ghost"
					size="icon"
					aria-label={copy.close}
					className="ml-auto max-md:-order-1 max-md:mr-1"
					onClick={onClose}
				>
					<IconX />
				</Button>
			</header>
			{note && <p className="border-b px-3 py-1.5 text-xs text-muted-foreground">{note}</p>}
			<div role="tabpanel" className="min-h-0 flex-1 overflow-auto">
				{tab === 'trade' && (
					<PaperTicket
						key={symbol}
						symbol={symbol}
						last={last}
						intent={intent === shown.stale ? undefined : intent}
						suggested={suggestedQuantity(account, prices, last, share)}
						account={account}
						prices={prices}
						rejection={rejection}
						onSubmit={onSubmit}
					/>
				)}
				{tab === 'positions' && (
					<PositionsTable account={account} prices={prices} onClose={onClosePosition} />
				)}
				{tab === 'orders' && <OrdersTable account={account} onCancel={onCancelOrder} />}
				{tab === 'history' && <HistoryTable account={account} />}
				{tab === 'portfolio' && <PaperPortfolio account={account} prices={prices} />}
				{tab === 'settings' && (
					<PaperSettingsForm
						key={account.settings.initial}
						settings={account.settings}
						locked={locked}
						onSave={onConfigure}
						onReset={onReset}
					/>
				)}
			</div>
		</section>
	)
}
