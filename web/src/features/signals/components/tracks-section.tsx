import { IconChevronRight, IconSearch } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { frameName } from '#/analysis'
import { cn } from '$/cn'
import { PAGE_ROWS, showsFilters } from '$/listing'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Status } from '@ui/status'

import type { Track } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { describeTrackReason } from '../engine/reasons'
import { formatPercent, toneOf } from '../engine/signal-format'
import { filterTracks, type TrackFilter } from '../engine/track-filter'
import { groupCounts, TRACK_GROUPS } from '../engine/track-group'
import { sortTracks } from '../engine/track-order'
import { useModels, useTracks } from '../hooks/use-signals'
import { TrackDrawer } from './track-drawer'
import { TrackStatusBadge } from './track-status'

const copy = signalsCopy.tracks
const cell = 'py-3 pr-6 align-top'

const TrackRow = ({ track, onOpen }: { track: Track; onOpen: () => void }) => {
	const result = track.qualification
	return (
		<tr
			className="group cursor-pointer border-t transition-colors hover:bg-muted/50"
			onClick={onOpen}
		>
			<th scope="row" className={cn(cell, 'pl-3 text-left font-medium')}>
				<button
					type="button"
					onClick={(event) => {
						event.stopPropagation()
						onOpen()
					}}
					className="rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{track.symbol}
					<span className="block text-xs font-normal whitespace-nowrap text-muted-foreground">
						{frameName(track.resolution)}
					</span>
				</button>
			</th>
			<td className={cn(cell, 'max-sm:hidden')}>{track.model}</td>
			<td className={cell}>
				<TrackStatusBadge status={track.status} />
				<span className="mt-0.5 block max-w-80 text-xs text-pretty text-muted-foreground">
					{describeTrackReason(track)}
				</span>
			</td>
			<td className={cn(cell, 'text-right font-data whitespace-nowrap')}>
				{result ? (
					<>
						<span className={toneOf(result.netPercent)}>
							{formatPercent(result.netPercent)}
						</span>
						<span className="block font-sans text-xs text-muted-foreground">
							{copy.trades(result.trades)}
						</span>
					</>
				) : (
					signalsCopy.none
				)}
			</td>
			<td className="w-8 py-3 pr-3 align-middle">
				<IconChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
			</td>
		</tr>
	)
}

const Results = ({ list }: { list: readonly Track[] }) => {
	const [filter, setFilter] = useState<TrackFilter>({ group: 'all', query: '' })
	const [limit, setLimit] = useState(PAGE_ROWS)
	const [opened, setOpened] = useState<string>()
	const counts = groupCounts(list)
	const found = filterTracks(list, filter, frameName)
	const picked = list.find((track) => track.id === opened)
	const change = (patch: Partial<TrackFilter>) => {
		setFilter((current) => ({ ...current, ...patch }))
		setLimit(PAGE_ROWS)
	}
	return (
		<>
			{showsFilters(list.length, false) && (
				<div className="flex flex-wrap items-center gap-3">
					<label className="relative w-full sm:w-72">
						<span className="sr-only">{copy.search}</span>
						<IconSearch
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							type="search"
							value={filter.query}
							placeholder={copy.search}
							className="pl-8"
							onChange={(event) => change({ query: event.target.value })}
						/>
					</label>
					<Segmented<TrackFilter['group']>
						label={copy.filter}
						value={filter.group}
						className="no-scrollbar w-fit max-w-full overflow-x-auto whitespace-nowrap"
						options={[
							{ value: 'all', label: copy.filters.all, badge: list.length },
							...TRACK_GROUPS.map((value) => ({
								value,
								label: copy.filters[value],
								badge: counts[value],
							})).filter(({ value, badge }) => badge > 0 || value === filter.group),
						]}
						onChange={(group) => change({ group })}
					/>
				</div>
			)}
			{found.length === 0 && (
				<div role="status" className="flex flex-wrap items-center gap-3 py-6 text-sm">
					<p className="text-muted-foreground">{copy.noMatch}</p>
					<Button
						size="sm"
						variant="outline"
						onClick={() => change({ group: 'all', query: '' })}
					>
						{copy.clear}
					</Button>
				</div>
			)}
			{found.length > 0 && (
				<table className="w-full border-b text-sm">
					<caption className="sr-only">{copy.caption}</caption>
					<thead>
						<tr className="text-left text-xs text-muted-foreground">
							<th scope="col" className="pb-2 pl-3 font-normal">
								{copy.columns.market}
							</th>
							<th scope="col" className="pb-2 font-normal max-sm:hidden">
								{copy.columns.strategy}
							</th>
							<th scope="col" className="pb-2 font-normal">
								{copy.columns.status}
							</th>
							<th scope="col" className="pr-6 pb-2 text-right font-normal">
								{copy.columns.result}
							</th>
							<th scope="col">
								<span className="sr-only">{copy.columns.open}</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{found.slice(0, limit).map((track) => (
							<TrackRow
								key={track.id}
								track={track}
								onOpen={() => setOpened(track.id)}
							/>
						))}
					</tbody>
				</table>
			)}
			{found.length > limit && (
				<div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
					<Button
						size="sm"
						variant="outline"
						onClick={() => setLimit((current) => current + PAGE_ROWS)}
					>
						{copy.more(Math.min(PAGE_ROWS, found.length - limit))}
					</Button>
					<span>{copy.shown(limit, found.length)}</span>
				</div>
			)}
			{picked && <TrackDrawer track={picked} onClose={() => setOpened(undefined)} />}
		</>
	)
}

export const TracksSection = () => {
	const tracks = useTracks()
	const models = useModels()
	const list = sortTracks(tracks.data ?? [])
	return (
		<section aria-label={copy.title} className="flex flex-col gap-4">
			{tracks.isPending && <PageLoading />}
			{tracks.isError && <Status level="critical">{copy.failed}</Status>}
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
			{list.length > 0 && <Results list={list} />}
		</section>
	)
}
