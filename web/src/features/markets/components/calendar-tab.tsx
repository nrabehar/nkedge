import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import { economyCopy as copy } from '../economy-copy'
import { daysOf, nextOf, weekOf, type EconomySearch } from '../engine/calendar'
import { releaseName } from '../engine/release-name'
import { placeOf, waitText } from '../engine/words'
import { useCalendar } from '../hooks/use-economy'
import { useBoard } from '../hooks/use-markets'
import { CalendarDaySection } from './calendar-day'
import { EconomyNow } from './economy-now'

const LEVELS = [
	{ value: '3', label: copy.importance.big },
	{ value: '2', label: copy.importance.medium },
	{ value: '1', label: copy.importance.all },
] as const
const dayMonth = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' })
const DAY_MS = 86_400_000

export const CalendarTab = ({
	search,
	onSearch,
}: {
	search: EconomySearch
	onSearch: (patch: EconomySearch) => void
}) => {
	const now = useNow(30_000)
	const offset = search.week ?? 0
	const { from, to } = weekOf(now, offset)
	const level = search.level ?? 2
	const calendar = useCalendar({
		from: from.toISOString(),
		to: to.toISOString(),
		minImportance: level,
	})
	const markets = useBoard('day').data?.markets ?? []
	const loaded = calendar.data ?? []
	const places = [...new Set([...loaded.map(({ subject }) => subject), search.place])]
		.filter((place) => place !== undefined)
		.toSorted((a, b) => placeOf(a).localeCompare(placeOf(b)))
	const entries = loaded.filter(
		(entry) =>
			(!search.place || entry.subject === search.place) &&
			(!search.market || entry.markets.some(({ id }) => id === search.market)),
	)
	const next = offset === 0 ? nextOf(entries, now) : undefined
	const wait = next ? waitText(Date.parse(next.scheduledAt), now) : ''
	const move = (week: number) => onSearch({ week: week === 0 ? undefined : week })

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-wrap items-center gap-3">
				<div className="flex items-center gap-1">
					<Button
						variant="outline"
						size="icon"
						aria-label={copy.week.previous}
						title={copy.week.previous}
						onClick={() => move(offset - 1)}
					>
						<IconChevronLeft />
					</Button>
					<span className="min-w-36 text-center text-sm font-medium" aria-live="polite">
						{copy.week.range(
							dayMonth.format(from),
							dayMonth.format(to.getTime() - DAY_MS / 2),
						)}
					</span>
					<Button
						variant="outline"
						size="icon"
						aria-label={copy.week.next}
						title={copy.week.next}
						disabled={offset >= 26}
						onClick={() => move(offset + 1)}
					>
						<IconChevronRight />
					</Button>
					{offset !== 0 && (
						<Button variant="ghost" onClick={() => move(0)}>
							{copy.week.current}
						</Button>
					)}
				</div>
				<Segmented
					label={copy.importance.label}
					value={String(level) as (typeof LEVELS)[number]['value']}
					options={LEVELS}
					onChange={(value) => onSearch({ level: Number(value) })}
				/>
				<div className="flex flex-wrap gap-2 sm:ml-auto">
					<Select
						aria-label={copy.place.label}
						value={search.place ?? ''}
						onValueChange={(place) => onSearch({ place: place || undefined })}
						className="w-40"
					>
						<option value="">{copy.place.all}</option>
						{places.map((place) => (
							<option key={place} value={place}>
								{placeOf(place)}
							</option>
						))}
					</Select>
					<Select
						aria-label={copy.market.label}
						value={search.market ?? ''}
						onValueChange={(market) => onSearch({ market: market || undefined })}
						className="w-40"
					>
						<option value="">{copy.market.all}</option>
						{markets.map((market) => (
							<option key={market.id} value={market.id}>
								{market.name}
							</option>
						))}
					</Select>
				</div>
			</div>
			{offset === 0 && <EconomyNow markets={markets} />}
			{next && (
				<button
					type="button"
					onClick={() => onSearch({ release: next.id })}
					className="cursor-pointer self-start rounded-sm text-left text-lg font-medium tracking-tight outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
				>
					{Date.parse(next.scheduledAt) <= now
						? copy.nextNow(`${placeOf(next.subject)}, ${releaseName(next.title)}`)
						: copy.next(`${placeOf(next.subject)}, ${releaseName(next.title)}`, wait)}
				</button>
			)}
			{calendar.isPending && <PageLoading />}
			{calendar.isError && !calendar.data && (
				<div className="flex items-center gap-3">
					<Status level="critical">{copy.failed}</Status>
					<Button size="sm" variant="outline" onClick={() => void calendar.refetch()}>
						{copy.retry}
					</Button>
				</div>
			)}
			{calendar.data && entries.length === 0 && (
				<PageNotice title={copy.empty.title}>{copy.empty.text}</PageNotice>
			)}
			{daysOf(entries).map((day) => (
				<CalendarDaySection
					key={day.at.getTime()}
					day={day}
					now={now}
					onOpen={(release) => onSearch({ release })}
				/>
			))}
		</div>
	)
}
