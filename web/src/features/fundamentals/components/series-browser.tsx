import { IconPencil, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { useDebounced } from '$/use-debounced'
import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'

import { Button } from '@ui/button'

import { SERIES_KINDS, type MacroSeries } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { linePath } from '../engine/line-path'
import { useObservations, useSeriesData, useSources } from '../hooks/use-fundamentals'
import { DataState } from './data-state'
import { SeriesDialog } from './series-dialog'

const copy = fundamentalsCopy.data
const WIDTH = 640
const HEIGHT = 160

const value = (number: number): string =>
	formatDecimal(String(number), { maximumFractionDigits: 4 })

const day = (iso: string): string =>
	new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

const SeriesHistory = ({ series, onEdit }: { series: MacroSeries; onEdit: () => void }) => {
	const observations = useObservations(series.id)
	const points = observations.data ?? []
	const shape = linePath(
		points.map((point) => point.value),
		WIDTH,
		HEIGHT,
	)
	return (
		<div className="flex min-w-0 flex-col gap-3">
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<div className="flex flex-col">
					<span className="text-sm font-medium">{series.name}</span>
					<span className="font-data text-[11px] text-muted-foreground">
						{series.subject} · {kindLabel(series.kind)} · {series.unit}
					</span>
				</div>
				<div className="flex items-center gap-3">
					{series.latest && (
						<span className="font-data text-lg tabular-nums">
							{value(series.latest.value)}
						</span>
					)}
					<Button size="sm" variant="outline" onClick={onEdit}>
						<IconPencil aria-hidden="true" />
						{fundamentalsCopy.series.edit}
					</Button>
				</div>
			</div>
			<DataState
				query={observations}
				empty={points.length === 0}
				emptyText={copy.noObservations}
			>
				<figure className="flex flex-col gap-1">
					<svg
						viewBox={`-4 -8 ${WIDTH + 8} ${HEIGHT + 16}`}
						preserveAspectRatio="none"
						className="h-44 w-full text-foreground"
						role="img"
						aria-label={`${series.name}: ${value(shape.min)} to ${value(shape.max)}`}
					>
						<line
							x1={0}
							x2={WIDTH}
							y1={0}
							y2={0}
							className="stroke-border"
							strokeDasharray="2 4"
						/>
						<line
							x1={0}
							x2={WIDTH}
							y1={HEIGHT}
							y2={HEIGHT}
							className="stroke-border"
							strokeDasharray="2 4"
						/>
						<path
							d={shape.path}
							fill="none"
							stroke="currentColor"
							strokeWidth={1.5}
							vectorEffect="non-scaling-stroke"
						/>
						{shape.last && (
							<path
								d={`M${shape.last.x} ${shape.last.y} l0 0`}
								stroke="currentColor"
								strokeWidth={6}
								strokeLinecap="round"
								vectorEffect="non-scaling-stroke"
							/>
						)}
					</svg>
					<figcaption className="flex justify-between font-data text-[11px] text-muted-foreground tabular-nums">
						<span>{points[0] ? day(points[0].period) : ''}</span>
						<span>
							{value(shape.min)} – {value(shape.max)}
						</span>
						<span>{points.at(-1) ? day(points.at(-1)?.period ?? '') : ''}</span>
					</figcaption>
				</figure>
				<div className="max-h-64 overflow-y-auto rounded-lg border">
					<table className="w-full text-xs">
						<thead className="sticky top-0 border-b bg-background text-left text-muted-foreground">
							<tr>
								<th scope="col" className="px-3 py-1.5 font-normal">
									{copy.period}
								</th>
								<th scope="col" className="px-3 py-1.5 text-right font-normal">
									{copy.latest}
								</th>
								<th scope="col" className="px-3 py-1.5 text-right font-normal">
									{copy.firstValue}
								</th>
								<th scope="col" className="px-3 py-1.5 font-normal">
									{copy.availableAt}
								</th>
							</tr>
						</thead>
						<tbody className="divide-y font-data tabular-nums">
							{points.toReversed().map((point) => (
								<tr key={point.period}>
									<td className="px-3 py-1.5">{day(point.period)}</td>
									<td className="px-3 py-1.5 text-right">{value(point.value)}</td>
									<td
										className={cn(
											'px-3 py-1.5 text-right',
											point.firstValue !== point.value
												? 'text-info'
												: 'text-muted-foreground',
										)}
									>
										{value(point.firstValue)}
									</td>
									<td className="px-3 py-1.5 text-muted-foreground">
										{new Date(point.availableAt).toLocaleString()}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</DataState>
		</div>
	)
}

const kindLabel = (kind: string): string => {
	const known = SERIES_KINDS.find((item) => item === kind)
	return known ? fundamentalsCopy.series.kinds[known] : kind
}

type SeriesBrowserProps = {
	source: string | undefined
	search: string
	selected: string | undefined
	onSelect: (id: string) => void
}

export const SeriesBrowser = ({ source, search, selected, onSelect }: SeriesBrowserProps) => {
	const series = useSeriesData(source)
	const sources = useSources()
	const [editing, setEditing] = useState<{ series?: MacroSeries }>()
	const holders = (sources.data ?? []).filter((item) => item.kind === 'series')
	const term = useDebounced(search.trim().toLowerCase(), 150)
	const list = (series.data ?? []).filter(
		(item) =>
			term === '' ||
			item.name.toLowerCase().includes(term) ||
			item.subject.toLowerCase().includes(term),
	)
	const current = list.find((item) => item.id === selected) ?? list[0]

	return (
		<>
			{holders.length > 0 && (
				<Button size="sm" className="self-start" onClick={() => setEditing({})}>
					<IconPlus aria-hidden="true" />
					{fundamentalsCopy.series.add}
				</Button>
			)}
			{editing && (
				<SeriesDialog
					series={editing.series}
					sources={holders}
					source={source}
					onClose={() => setEditing(undefined)}
				/>
			)}
			<DataState query={series} empty={list.length === 0}>
				<div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
					<ul
						className="flex max-h-[32rem] flex-col overflow-y-auto rounded-lg border"
						aria-label={copy.views.series}
					>
						{list.map((item) => (
							<li key={item.id}>
								<button
									type="button"
									aria-current={item.id === current?.id}
									onClick={() => onSelect(item.id)}
									className="flex w-full items-baseline justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted/50 aria-current:bg-accent"
								>
									<span className="min-w-0 truncate">{item.name}</span>
									<span className="font-data text-xs text-muted-foreground tabular-nums">
										{item.latest ? value(item.latest.value) : '—'}
									</span>
								</button>
							</li>
						))}
					</ul>
					{current ? (
						<SeriesHistory
							series={current}
							onEdit={() => setEditing({ series: current })}
						/>
					) : (
						<p className="text-sm text-muted-foreground">{copy.pickSeries}</p>
					)}
				</div>
			</DataState>
		</>
	)
}
