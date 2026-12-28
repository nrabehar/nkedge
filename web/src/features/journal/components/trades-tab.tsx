import { cn } from '$/cn'
import { showsFilters } from '$/listing'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'

import type { JournalTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatStamp, formatMultiple, toneOf } from '../engine/format'
import { filtersOf, isFiltering, type JournalSearch, type SearchPatch } from '../engine/page-search'
import { useExportTrades } from '../hooks/use-export'
import { useJournalTrades } from '../hooks/use-journal'
import { TradeFilterBar } from './trade-filters'

const copy = journalCopy.trades

const multipleOf = (trade: JournalTrade): string =>
	trade.status === 'open' ||
	trade.result === null ||
	trade.riskMoney === null ||
	trade.riskMoney <= 0
		? journalCopy.none
		: formatMultiple(trade.result / trade.riskMoney)

const TradeRow = ({ trade, onOpen }: { trade: JournalTrade; onOpen: () => void }) => {
	const open = trade.status === 'open'
	return (
		<tr
			onClick={onOpen}
			className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-muted/50"
		>
			<td className="py-2.5 pr-4 pl-2">
				<button
					type="button"
					aria-label={journalCopy.positions.details(trade.symbol)}
					className="cursor-pointer rounded-sm text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{trade.symbol}
				</button>{' '}
				<span className={cn('text-sm', trade.side === 'long' ? 'text-up' : 'text-down')}>
					{journalCopy.side[trade.side]}
				</span>
				<span className="block text-xs text-muted-foreground sm:hidden">
					{formatStamp(trade.exitAt ?? trade.entryAt)}
				</span>
			</td>
			<td className="hidden py-2.5 pr-4 whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
				{formatStamp(trade.entryAt)}
			</td>
			<td className="hidden py-2.5 pr-4 whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
				{open || !trade.exitAt ? copy.stillOpen : formatStamp(trade.exitAt)}
			</td>
			<td className="max-w-56 py-2.5 pr-4 max-lg:hidden">
				<span
					className="block truncate text-muted-foreground"
					title={trade.tags.join(', ')}
				>
					{trade.tags.join(', ')}
				</span>
			</td>
			<td className="hidden py-2.5 pr-4 text-right tabular-nums sm:table-cell">
				{multipleOf(trade)}
			</td>
			<td className="py-2.5 pr-2 text-right whitespace-nowrap">
				<span
					className={cn(
						'font-data font-medium tabular-nums',
						toneOf(open ? null : trade.result),
					)}
				>
					{open
						? journalCopy.none
						: trade.result === null
							? copy.unknown
							: formatMoney(trade.result, trade.currency, { signed: true })}
				</span>
				{trade.estimated && (
					<span className="block text-xs text-muted-foreground">{copy.estimated}</span>
				)}
			</td>
		</tr>
	)
}

type TradesTabProps = {
	search: JournalSearch
	onChange: (patch: SearchPatch) => void
	onAdd: () => void
	onImport: () => void
}

export const TradesTab = ({ search, onChange, onAdd, onImport }: TradesTabProps) => {
	const filters = filtersOf(search)
	const pages = useJournalTrades(filters)
	const exporting = useExportTrades()
	const filtering = isFiltering(search)
	const rows = pages.data?.pages.flatMap((page) => page.trades) ?? []
	const total = pages.data?.pages[0]?.total ?? 0

	if (pages.isPending) return <PageLoading />
	if (!pages.data)
		return (
			<PageNotice
				action={
					<Button size="sm" variant="outline" onClick={() => void pages.refetch()}>
						{journalCopy.retry}
					</Button>
				}
			>
				{journalCopy.failed}
			</PageNotice>
		)
	if (total === 0 && !filtering)
		return (
			<PageNotice
				title={copy.empty}
				action={
					<>
						<Button onClick={onAdd}>{journalCopy.add}</Button>
						<Button variant="outline" onClick={onImport}>
							{journalCopy.import}
						</Button>
					</>
				}
			>
				{copy.emptyHint}
			</PageNotice>
		)
	return (
		<div className="flex flex-col gap-4">
			{showsFilters(total, filtering) && (
				<TradeFilterBar search={search} onChange={onChange} />
			)}
			<div className="flex items-center justify-between gap-4 text-sm">
				<span aria-live="polite" className="text-muted-foreground tabular-nums">
					{copy.count(total)}
				</span>
				{total > 0 && (
					<Button
						size="sm"
						variant="outline"
						disabled={exporting.isPending}
						onClick={() => exporting.mutate(filters)}
					>
						{exporting.isPending ? copy.exporting : copy.export}
					</Button>
				)}
			</div>
			{total === 0 ? (
				<p className="py-6 text-sm text-muted-foreground">{copy.noMatch}</p>
			) : (
				<table
					className={cn(
						'w-full text-sm transition-opacity',
						pages.isPlaceholderData && 'opacity-60',
					)}
				>
					<thead className="border-b text-left text-xs text-muted-foreground">
						<tr className="[&>th]:py-2 [&>th]:font-medium">
							<th className="pr-4 pl-2">{copy.columns.market}</th>
							<th className="hidden pr-4 sm:table-cell">{copy.columns.opened}</th>
							<th className="hidden pr-4 sm:table-cell">{copy.columns.closed}</th>
							<th className="pr-4 max-lg:hidden">{copy.columns.tags}</th>
							<th className="hidden pr-4 text-right sm:table-cell">
								{copy.columns.r}
							</th>
							<th className="pr-2 text-right">{copy.columns.result}</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((trade) => (
							<TradeRow
								key={trade.id}
								trade={trade}
								onOpen={() => onChange({ trade: trade.id })}
							/>
						))}
					</tbody>
				</table>
			)}
			{pages.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={pages.isFetchingNextPage}
					onClick={() => void pages.fetchNextPage()}
				>
					{copy.more(rows.length, total)}
				</Button>
			)}
		</div>
	)
}
