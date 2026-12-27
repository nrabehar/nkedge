import { useState } from 'react'

import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'
import { useDebounced } from '$/use-debounced'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { Segmented } from '@ui/segmented'

import { fundamentalsCopy } from '../copy'
import {
	IMPORTANCES,
	MIN_IMPORTANCE,
	RANGES,
	rangeWindow,
	revised,
	type Importance,
	type Range,
} from '../engine/data-filters'
import { useEventsData } from '../hooks/use-fundamentals'
import { DataState } from './data-state'

const copy = fundamentalsCopy.data
const PAGE = 100
const MAX = 500

const number = (value: number | null, unit: string | null): string =>
	value === null
		? '—'
		: `${formatDecimal(String(value), { maximumFractionDigits: 3 })}${unit && unit.length <= 2 ? unit : ''}`

const when = (iso: string): string =>
	new Date(iso).toLocaleString(undefined, {
		weekday: 'short',
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
	})

const cell = 'px-3 py-2 align-top'

export const ReleasesTable = ({
	source,
	search,
}: {
	source: string | undefined
	search: string
}) => {
	const now = useNow(60_000)
	const [range, setRange] = useState<Range>('past')
	const [importance, setImportance] = useState<Importance>('any')
	const [limit, setLimit] = useState(PAGE)
	const query = useDebounced(search.trim(), 300)
	const events = useEventsData({
		...rangeWindow(range, now),
		sourceId: source,
		search: query || undefined,
		minImportance: MIN_IMPORTANCE[importance],
		limit,
		order: range === 'upcoming' ? 'asc' : 'desc',
	})
	const rows = events.data ?? []

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-center gap-3">
				<Segmented<Range>
					label={copy.range}
					value={range}
					options={RANGES.map((value) => ({ value, label: copy.ranges[value] }))}
					onChange={(value) => {
						setRange(value)
						setLimit(PAGE)
					}}
				/>
				<Segmented<Importance>
					label={copy.importance}
					value={importance}
					options={IMPORTANCES.map((value) => ({
						value,
						label: copy.importances[value],
					}))}
					onChange={(value) => {
						setImportance(value)
						setLimit(PAGE)
					}}
				/>
				{events.data && (
					<span className="text-xs text-muted-foreground">
						{copy.count(events.data.length, limit)}
					</span>
				)}
			</div>
			<DataState query={events} empty={rows.length === 0}>
				<div
					className={cn(
						'max-h-[70vh] overflow-auto rounded-lg border transition-opacity',
						events.isFetching && 'opacity-70',
					)}
				>
					<table className="w-full text-sm">
						<thead className="sticky top-0 z-10 border-b bg-background text-left text-xs text-muted-foreground">
							<tr>
								<th scope="col" className={cn(cell, 'font-normal')}>
									{copy.columns.when}
								</th>
								<th scope="col" className={cn(cell, 'font-normal')}>
									{copy.columns.event}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.columns.actual}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.columns.consensus}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.columns.previous}
								</th>
								<th scope="col" className={cn(cell, 'font-normal')}>
									{copy.columns.source}
								</th>
							</tr>
						</thead>
						<tbody className="divide-y">
							{rows.map((event) => (
								<tr key={event.id}>
									<td
										className={cn(
											cell,
											'font-data text-xs whitespace-nowrap text-muted-foreground tabular-nums',
										)}
									>
										{when(event.scheduledAt)}
									</td>
									<td className={cn(cell, 'min-w-64')}>
										<span className="flex items-center gap-2">
											<span className="font-data text-[11px] text-muted-foreground">
												{event.subject}
											</span>
											<span
												className="flex gap-0.5"
												aria-label={`${copy.columns.impact} ${event.importance}`}
											>
												{[1, 2, 3].map((level) => (
													<span
														key={level}
														className={cn(
															'h-2.5 w-1 rounded-sm',
															level <= event.importance
																? event.importance >= 3
																	? 'bg-down'
																	: 'bg-warning'
																: 'bg-muted',
														)}
													/>
												))}
											</span>
											<span>{event.title}</span>
											{event.period && (
												<span className="text-xs text-muted-foreground">
													{event.period}
												</span>
											)}
										</span>
									</td>
									<td className={cn(cell, 'text-right font-data tabular-nums')}>
										{number(event.actual, event.unit)}
										{revised(event) && (
											<span className="ml-1 text-info" title={copy.revised}>
												*
											</span>
										)}
									</td>
									<td
										className={cn(
											cell,
											'text-right font-data text-muted-foreground tabular-nums',
										)}
									>
										{number(event.forecast, event.unit)}
									</td>
									<td
										className={cn(
											cell,
											'text-right font-data text-muted-foreground tabular-nums',
										)}
									>
										{number(event.previous, event.unit)}
									</td>
									<td
										className={cn(
											cell,
											'text-xs whitespace-nowrap text-muted-foreground',
										)}
									>
										{event.source}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				{events.data && events.data.length >= limit && limit < MAX && (
					<Button
						size="sm"
						variant="outline"
						className="self-start"
						disabled={events.isFetching}
						onClick={() => setLimit((current) => Math.min(MAX, current + PAGE))}
					>
						{events.isFetching ? copy.loadingMore : copy.showMore(PAGE)}
					</Button>
				)}
			</DataState>
		</div>
	)
}
