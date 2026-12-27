import { useState } from 'react'

import { useBiasBoard, useReleases } from '#/fundamentals'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'
import { Status } from '@ui/status'

import { homeCopy } from '../copy'
import { releaseGroups, untilLabel } from '../engine/desk'

const copy = homeCopy.releases
const HOUR_MS = 3_600_000
const TICKS = [0, 6, 12, 18] as const
const SHOWN = 6
const places = new Intl.DisplayNames('en', { type: 'region', fallback: 'code' })
const placeOf = (currency: string): string =>
	/^[A-Z]{3}$/.test(currency) ? (places.of(currency.slice(0, 2)) ?? currency) : currency
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

export const NextReleases = ({ now }: { now: number }) => {
	const [picked, setPicked] = useState<string>()
	const [all, setAll] = useState(false)
	const board = useBiasBoard()
	const releases = useReleases((board.data?.subjects ?? []).map((row) => row.subject))
	const groups = releaseGroups(releases.data ?? [], now)
	const current = groups.find((group) => group.at === picked) ?? groups[0]
	const largest = Math.max(1, ...groups.map((group) => group.events.length))
	const failed = board.isError || releases.isError
	const loading = board.isLoading || releases.isLoading

	return (
		<section aria-label={copy.title} className="rounded-xl border bg-card px-6 py-5">
			<h2 className="text-lg font-semibold tracking-tight">{copy.title}</h2>
			{current && <p className="mt-1 text-sm text-muted-foreground">{copy.hint}</p>}
			{loading && <PageLoading />}
			{failed && <Status level="critical">{copy.failed}</Status>}
			{!loading && !failed && !current && (
				<p className="pt-2 text-muted-foreground">{copy.empty}</p>
			)}
			{current && (
				<>
					<div className="relative mt-2 h-24 border-b">
						{TICKS.map((hour) => (
							<span
								key={hour}
								aria-hidden="true"
								className="absolute inset-y-0 border-l border-dashed"
								style={{ left: `${(hour / 24) * 100}%` }}
							/>
						))}
						{groups.map((group) => {
							const selected = group === current
							const major = group.events.some((event) => event.importance >= 3)
							return (
								<button
									key={group.at}
									type="button"
									aria-pressed={selected}
									aria-label={copy.at(
										clock.format(new Date(group.at)),
										group.events.length,
									)}
									onClick={() => {
										setPicked(group.at)
										setAll(false)
									}}
									className="group absolute bottom-0 flex h-full w-5 -translate-x-1/2 items-end justify-center rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
									style={{ left: `${group.position * 100}%` }}
								>
									<span
										className={cn(
											'w-1.5 rounded-t-full transition-[background-color,width] duration-150 group-hover:w-2.5',
											selected
												? 'w-2.5 bg-foreground'
												: major
													? 'bg-foreground/60'
													: 'bg-muted-foreground/40',
										)}
										style={{
											height: `${25 + (group.events.length / largest) * 60}%`,
										}}
									/>
								</button>
							)
						})}
					</div>
					<div
						aria-hidden="true"
						className="relative h-7 pt-1.5 font-data text-xs text-muted-foreground"
					>
						{TICKS.map((hour) => (
							<span
								key={hour}
								className="absolute"
								style={{ left: `${(hour / 24) * 100}%` }}
							>
								{hour === 0
									? copy.now
									: clock.format(new Date(now + hour * HOUR_MS))}
							</span>
						))}
					</div>
					<div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 md:grid-cols-[11rem_minmax(0,1fr)]">
						<p>
							<span className="block font-data text-2xl font-medium">
								{clock.format(new Date(current.at))}
							</span>
							<span className="text-sm text-muted-foreground">
								{copy.until(untilLabel(current.at, now))}
							</span>
						</p>
						<ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
							{(all ? current.events : current.events.slice(0, SHOWN)).map(
								(event) => (
									<li
										key={event.id}
										className="flex items-baseline gap-3 py-1.5 max-sm:flex-wrap max-sm:gap-y-0"
									>
										<span className="w-28 shrink-0 truncate font-medium">
											{placeOf(event.subject)}
										</span>
										<span
											className="min-w-0 flex-1 truncate"
											title={event.title}
										>
											{event.title}
										</span>
										{event.forecast !== null && (
											<span className="shrink-0 text-sm text-muted-foreground tabular-nums">
												{copy.forecast(
													`${event.forecast}${event.unit === '%' ? '%' : ''}`,
												)}
											</span>
										)}
									</li>
								),
							)}
							{!all && current.events.length > SHOWN && (
								<li className="pt-2">
									<Button
										size="sm"
										variant="outline"
										onClick={() => setAll(true)}
									>
										{copy.more(current.events.length)}
									</Button>
								</li>
							)}
						</ul>
					</div>
				</>
			)}
		</section>
	)
}
