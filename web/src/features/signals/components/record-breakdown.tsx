import { useState } from 'react'

import { frameName } from '#/analysis'
import { cn } from '$/cn'
import { SEARCHABLE_ROWS } from '$/listing'
import { Button } from '@ui/button'
import { Segmented } from '@ui/segmented'

import type { RecordSlice, SignalKind, SignalRecord } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { formatPercent, toneOf } from '../engine/signal-format'

const copy = signalsCopy.results
const VIEWS = ['markets', 'strategies', 'resolutions', 'sides'] as const
type View = (typeof VIEWS)[number]

const labelOf = (view: View, slice: RecordSlice, kind: SignalKind): string => {
	if (view === 'resolutions') return frameName(slice.label)
	if (view !== 'sides') return slice.label
	const words = kind === 'published' ? signalsCopy.advice : signalsCopy.bets
	return slice.label === 'short' ? words.short : words.long
}

export const RecordBreakdown = ({ record, kind }: { record: SignalRecord; kind: SignalKind }) => {
	const [view, setView] = useState<View>('markets')
	const [all, setAll] = useState(false)
	const slices = record[view]
	const largest = Math.max(...slices.map((slice) => Math.abs(slice.netPercent)), Number.EPSILON)
	return (
		<section aria-label={copy.breakdown} className="flex flex-col gap-3">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-lg font-semibold tracking-tight">{copy.breakdown}</h2>
				<Segmented<View>
					label={copy.breakdown}
					value={view}
					options={VIEWS.map((value) => ({ value, label: copy.views[value] }))}
					onChange={(next) => {
						setView(next)
						setAll(false)
					}}
				/>
			</div>
			<ul className="divide-y border-y">
				{(all ? slices : slices.slice(0, SEARCHABLE_ROWS)).map((slice) => (
					<li
						key={slice.key}
						className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-2.5 text-sm sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_8rem_6rem]"
					>
						<span className="truncate font-medium">{labelOf(view, slice, kind)}</span>
						<span
							aria-hidden="true"
							className={cn('h-1.5 max-sm:hidden', toneOf(slice.netPercent))}
						>
							<span
								className="block h-full rounded-full bg-current"
								style={{
									width: `${Math.max(1, (Math.abs(slice.netPercent) / largest) * 100)}%`,
								}}
							/>
						</span>
						<span className="text-muted-foreground max-sm:order-last max-sm:col-span-2">
							{copy.wonOf(slice.wins, slice.closed)}
						</span>
						<span className={cn('text-right font-data', toneOf(slice.netPercent))}>
							{formatPercent(slice.netPercent)}
						</span>
					</li>
				))}
			</ul>
			{!all && slices.length > SEARCHABLE_ROWS && (
				<Button size="sm" variant="outline" className="w-fit" onClick={() => setAll(true)}>
					{copy.showAll(slices.length)}
				</Button>
			)}
		</section>
	)
}
