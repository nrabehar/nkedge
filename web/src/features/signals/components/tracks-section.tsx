import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'

import type { Track } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { describeTrackReason } from '../engine/reasons'
import { formatPercent, formatProfitFactor, toneOf } from '../engine/signal-format'
import { groupCounts, groupOf, TRACK_GROUPS, type TrackGroup } from '../engine/track-group'
import { sortTracks } from '../engine/track-order'
import { useModels, useTracks } from '../hooks/use-signals'
import { FoldBars } from './fold-bars'
import { TrackStatusBadge } from './track-status'

const head = 'pr-6 pb-2 font-normal'
const cell = 'py-3 pr-6 align-top'
const NUMERIC = new Set(['trades', 'profitFactor', 'net', 'drawdown'])
const number = 'py-3 pr-6 text-right align-top font-data whitespace-nowrap'

const LiveRecord = ({ record }: { record: Track['record'] }) => {
	const copy = signalsCopy.tracks
	if (record.closed === 0) return <span className="text-muted-foreground">{copy.noRecord}</span>
	return (
		<span className="flex flex-col font-data text-xs">
			<span>{copy.record(record.closed, record.wins)}</span>
			<span className={toneOf(record.netPercent)}>{formatPercent(record.netPercent)}</span>
		</span>
	)
}

const TrackRow = ({ track }: { track: Track }) => {
	const result = track.qualification
	const none = signalsCopy.none
	return (
		<tr className="border-t">
			<th scope="row" className="py-3 pr-6 text-left align-top font-medium">
				{track.model}
			</th>
			<td className={cn(cell, 'font-data whitespace-nowrap')}>
				{track.symbol}
				<span className="ml-1.5 text-muted-foreground">{track.resolution}</span>
			</td>
			<td className={cell}>
				<TrackStatusBadge status={track.status} />
			</td>
			<td className={cn(cell, 'max-w-64 text-muted-foreground')}>
				{describeTrackReason(track)}
			</td>
			<td className={number}>{result ? result.trades : none}</td>
			<td className={number}>{result ? formatProfitFactor(result.profitFactor) : none}</td>
			<td className={cn(number, result && toneOf(result.netPercent))}>
				{result ? formatPercent(result.netPercent) : none}
			</td>
			<td className={number}>{result ? formatPercent(-result.maxDrawdownPercent) : none}</td>
			<td className={cell}>
				{result && result.foldPercents.length > 0 ? (
					<FoldBars folds={result.foldPercents} />
				) : (
					none
				)}
			</td>
			<td className={cell}>
				<LiveRecord record={track.record} />
			</td>
		</tr>
	)
}

type Filter = TrackGroup | 'all'

export const TracksSection = () => {
	const copy = signalsCopy.tracks
	const tracks = useTracks()
	const models = useModels()
	const [filter, setFilter] = useState<Filter>('all')
	const list = sortTracks(tracks.data ?? [])
	const counts = groupCounts(list)
	const shown = list.filter((track) => filter === 'all' || groupOf(track.status) === filter)

	return (
		<section aria-label={copy.title} className="flex flex-col gap-4">
			{tracks.isPending && <PageLoading />}
			{tracks.isSuccess &&
				list.length === 0 &&
				models.isSuccess &&
				(models.data.length === 0 ? (
					<PageNotice
						title={copy.noModel.title}
						action={
							<Button asChild size="sm">
								<Link to="/admin/signals" search={{ tab: 'models' }}>
									{copy.noModel.action}
								</Link>
							</Button>
						}
					>
						{copy.noModel.text}
					</PageNotice>
				) : (
					<PageNotice title={copy.waiting.title}>{copy.waiting.text}</PageNotice>
				))}
			{list.length > 0 && (
				<Segmented<Filter>
					label={copy.filter}
					value={filter}
					className="w-fit max-w-full overflow-x-auto"
					options={[
						{ value: 'all', label: copy.filters.all, badge: list.length },
						...TRACK_GROUPS.map((value) => ({
							value,
							label: copy.filters[value],
							badge: counts[value],
						})),
					]}
					onChange={setFilter}
				/>
			)}
			{list.length > 0 && shown.length === 0 && (
				<p className="py-6 text-sm text-muted-foreground">{copy.noMatch}</p>
			)}
			{shown.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[60rem] border-b text-sm">
						<caption className="sr-only">{copy.caption}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								{Object.entries(copy.columns).map(([key, label]) => (
									<th
										key={key}
										scope="col"
										className={cn(head, NUMERIC.has(key) && 'text-right')}
									>
										{label}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{shown.map((track) => (
								<TrackRow key={track.id} track={track} />
							))}
						</tbody>
					</table>
				</div>
			)}
		</section>
	)
}
