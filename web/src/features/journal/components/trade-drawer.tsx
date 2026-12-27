import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { PageLoading } from '@ui/page-layout'

import type { JournalPosition, JournalTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatHeld } from '../engine/held'
import {
	formatMoney,
	formatPrice,
	formatSize,
	formatStamp,
	formatTimes,
	toneOf,
} from '../engine/format'
import { priceOf, withQuote } from '../engine/position-live'
import {
	journalError,
	useDeleteTrade,
	useJournalAccounts,
	useJournalPositions,
	useJournalTrade,
} from '../hooks/use-journal'
import { useLiveQuotes } from '../hooks/use-live-quotes'
import { CloseForm } from './close-form'
import { PositionLadder } from './position-ladder'
import { PositionNotes, TouchedNotice } from './position-notes'
import { PanelFacts, PanelSection, SidePanel } from './side-panel'
import { TradeChart } from './trade-chart'
import { TradeExits } from './trade-exits'
import { TradeForm } from './trade-form'
import { TradeNotes } from './trade-notes'

const copy = journalCopy.drawer
const words = journalCopy.positions

const Outcome = ({ trade, live }: { trade: JournalTrade; live: JournalPosition | undefined }) => {
	const value = trade.status === 'open' ? (live?.openResult ?? null) : trade.result
	if (value === null)
		return (
			<p className="text-sm text-muted-foreground">
				{trade.status === 'open' ? words.title : copy.resultUnknown}
			</p>
		)
	return (
		<p className="flex flex-wrap items-baseline gap-x-3">
			<span className={`font-data text-3xl font-medium tracking-tight ${toneOf(value)}`}>
				{formatMoney(value, trade.currency, { signed: true })}
			</span>
			{trade.riskMoney !== null && trade.riskMoney > 0 && (
				<span className="text-sm text-muted-foreground">
					{copy.perRisk(
						`${value < 0 ? '−' : '+'}${formatTimes(Math.abs(value / trade.riskMoney))}`,
					)}
				</span>
			)}
		</p>
	)
}

const factsOf = (trade: JournalTrade, now: number) => [
	{
		label: words.entry,
		value: `${formatPrice(trade.entryPrice)}, ${formatStamp(trade.entryAt)}`,
	},
	{ label: journalCopy.form.size, value: formatSize(trade.size) },
	{
		label: words.stop,
		value: trade.stop === null ? words.noStopSet : formatPrice(trade.stop, trade.entryPrice),
	},
	{
		label: words.target,
		value:
			trade.target === null ? words.noTargetSet : formatPrice(trade.target, trade.entryPrice),
	},
	...(trade.riskMoney === null
		? []
		: [{ label: copy.plannedRisk, value: formatMoney(trade.riskMoney, trade.currency) }]),
	...(trade.exits.length > 1 && trade.exitPrice !== null
		? [{ label: copy.averageExit, value: formatPrice(trade.exitPrice, trade.entryPrice) }]
		: []),
	{
		label: copy.held,
		value: formatHeld(
			(trade.exitAt === null ? now : Date.parse(trade.exitAt)) - Date.parse(trade.entryAt),
		),
	},
	...(trade.fees === 0
		? []
		: [{ label: copy.fees, value: formatMoney(trade.fees, trade.currency) }]),
	{
		label: copy.origin,
		value: trade.signal
			? `${journalCopy.source.signal}, ${trade.signal.model}`
			: journalCopy.source[trade.source],
	},
]

const Body = ({ trade, onClose }: { trade: JournalTrade; onClose: () => void }) => {
	const now = useNow(30_000)
	const [form, setForm] = useState<'edit' | 'close'>()
	const accounts = useJournalAccounts()
	const positions = useJournalPositions({ account: trade.accountId })
	const open = trade.status === 'open'
	const quotes = useLiveQuotes(open && trade.instrumentId ? [trade.instrumentId] : [])
	const remove = useDeleteTrade()
	const position = positions.data?.find(({ id }) => id === trade.id)
	const live = open && position ? withQuote(position, quotes) : undefined
	const account = accounts.data?.find(({ id }) => id === trade.accountId)
	const managed = account !== undefined && account.origin !== 'chart'
	return (
		<>
			<div className="flex flex-col gap-4">
				<Outcome trade={trade} live={live} />
				{live && (
					<>
						<PositionLadder position={live} />
						<TouchedNotice position={live} now={now} />
						<PositionNotes position={live} now={now} />
					</>
				)}
				{managed && (
					<div className="flex flex-wrap gap-2">
						{open && (
							<Button size="sm" onClick={() => setForm('close')}>
								{words.close}
							</Button>
						)}
						<Button size="sm" variant="outline" onClick={() => setForm('edit')}>
							{words.edit}
						</Button>
					</div>
				)}
			</div>
			<PanelSection title={copy.chart}>
				<TradeChart trade={trade} />
				{trade.instrumentId && (
					<Link
						to="/chart"
						search={{ market: trade.instrumentId }}
						className="w-fit rounded-sm text-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						{copy.openChart}
					</Link>
				)}
			</PanelSection>
			<PanelSection title={copy.facts}>
				<PanelFacts facts={factsOf(trade, now)} />
			</PanelSection>
			{trade.exits.length > 0 && (
				<PanelSection title={trade.exits.length > 1 ? copy.exits : copy.exit}>
					<TradeExits trade={trade} managed={managed} />
				</PanelSection>
			)}
			<PanelSection title={copy.notes}>
				<TradeNotes key={trade.id} trade={trade} />
			</PanelSection>
			{managed && (
				<div className="border-t pt-5">
					<ConfirmButton
						label={copy.delete}
						question={copy.deleteQuestion}
						onConfirm={async () => {
							await remove.mutateAsync(trade.id)
							onClose()
						}}
					/>
				</div>
			)}
			{form === 'edit' && (
				<TradeForm
					accounts={accounts.data ?? []}
					trade={trade}
					onClose={() => setForm(undefined)}
				/>
			)}
			{form === 'close' && (
				<CloseForm
					trade={trade}
					price={live && priceOf(live)}
					moneyPerPoint={live?.moneyPerPoint}
					onClose={() => setForm(undefined)}
				/>
			)}
		</>
	)
}

export const TradeDrawer = ({ id, onClose }: { id: string; onClose: () => void }) => {
	const trade = useJournalTrade(id)
	const { data } = trade
	return (
		<SidePanel
			title={data?.symbol ?? journalCopy.title}
			description={
				data ? `${journalCopy.side[data.side]}, ${formatStamp(data.entryAt)}` : null
			}
			closeLabel={copy.close}
			onClose={onClose}
		>
			{data ? (
				<Body trade={data} onClose={onClose} />
			) : trade.isError ? (
				<p className="text-sm text-muted-foreground">{journalError(trade.error)}</p>
			) : (
				<PageLoading />
			)}
		</SidePanel>
	)
}
