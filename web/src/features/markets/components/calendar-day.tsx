import { useState } from 'react'

import { PAGE_ROWS } from '$/listing'
import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { CalendarEntry } from '../api/economy-api'
import { economyCopy as copy } from '../economy-copy'
import { figureText, type CalendarDay } from '../engine/calendar'
import { releaseKind } from '../engine/release-kind'
import { releaseName } from '../engine/release-name'
import { clockText, placeOf, waitText } from '../engine/words'
import { ImportanceMark, SurpriseText } from './release-marks'

const CLEAR_RATIO = 1.3
const dayName = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' })

const Figure = ({ label, text, strong }: { label: string; text: string; strong?: boolean }) => (
	<span className="flex flex-col sm:items-end">
		<span className="text-xs text-muted-foreground sm:sr-only">{label}</span>
		<span
			className={cn(
				'font-data text-sm tabular-nums',
				strong ? 'font-medium' : 'text-muted-foreground',
			)}
		>
			{text}
		</span>
	</span>
)

const GRID = 'sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)_7rem_6rem_6rem] sm:items-center sm:gap-4'

const EntryRow = ({
	entry,
	now,
	onOpen,
}: {
	entry: CalendarEntry
	now: number
	onOpen: (id: string) => void
}) => {
	const at = Date.parse(entry.scheduledAt)
	const coming = at > now
	return (
		<li>
			<button
				type="button"
				onClick={() => onOpen(entry.id)}
				className={cn(
					'flex w-full cursor-pointer flex-col gap-2 px-4 py-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
					GRID,
				)}
			>
				<span className="flex items-baseline gap-2 sm:flex-col sm:gap-0">
					<span className="font-data text-sm font-medium tabular-nums">
						{clockText(at)}
					</span>
					{coming && (
						<span className="text-xs whitespace-nowrap text-muted-foreground">
							{copy.wait(waitText(at, now))}
						</span>
					)}
				</span>
				<span className="flex min-w-0 flex-col gap-0.5">
					<span className="flex min-w-0 items-center gap-2">
						<ImportanceMark importance={entry.importance} />
						<span className="shrink-0 text-sm text-muted-foreground">
							{placeOf(entry.subject)}
						</span>
						<span
							className="min-w-0 text-sm font-medium sm:truncate"
							title={entry.title}
						>
							{releaseName(entry.title)}
						</span>
					</span>
					<span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
						<span>{copy.kinds[releaseKind(entry.title)].name}</span>
						{entry.others.length > 0 && <span>{copy.others(entry.others.length)}</span>}
						{entry.strongest && entry.strongest.ratio >= CLEAR_RATIO && (
							<span>
								{copy.strongest(
									entry.strongest.symbol,
									entry.strongest.ratio.toFixed(1),
								)}
							</span>
						)}
					</span>
				</span>
				<span className="grid grid-cols-3 gap-4 sm:contents">
					<span className="flex flex-col sm:items-end">
						<Figure
							strong
							label={copy.columns.actual}
							text={figureText(entry.actual, entry.unit)}
						/>
						<SurpriseText surprise={entry.surprise} />
					</span>
					<Figure
						label={copy.columns.expected}
						text={figureText(entry.expected, entry.unit)}
					/>
					<Figure
						label={copy.columns.previous}
						text={figureText(entry.previous, entry.unit)}
					/>
				</span>
			</button>
		</li>
	)
}

export const CalendarDaySection = ({
	day,
	now,
	onOpen,
}: {
	day: CalendarDay
	now: number
	onOpen: (id: string) => void
}) => {
	const [all, setAll] = useState(false)
	const today = day.at.toDateString() === new Date(now).toDateString()
	const shown = all ? day.entries : day.entries.slice(0, PAGE_ROWS)
	return (
		<section className="flex flex-col gap-2">
			<div className={cn('px-4 max-sm:px-0', GRID)}>
				<h2 className="col-span-2 flex items-baseline gap-2 font-semibold">
					{dayName.format(day.at)}
					{today && (
						<span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-medium text-background">
							{copy.today}
						</span>
					)}
				</h2>
				{(['actual', 'expected', 'previous'] as const).map((column) => (
					<span
						key={column}
						aria-hidden="true"
						className="text-right text-xs text-muted-foreground max-sm:hidden"
					>
						{copy.columns[column]}
					</span>
				))}
			</div>
			<ul className="divide-y overflow-hidden rounded-xl border bg-card">
				{shown.map((entry) => (
					<EntryRow key={entry.id} entry={entry} now={now} onOpen={onOpen} />
				))}
			</ul>
			{day.entries.length > shown.length && (
				<Button
					size="sm"
					variant="outline"
					className="self-start"
					onClick={() => setAll(true)}
				>
					{copy.more(day.entries.length)}
				</Button>
			)}
		</section>
	)
}
