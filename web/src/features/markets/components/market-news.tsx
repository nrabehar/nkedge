import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@ui/button'

import type { MarketDetail } from '../api/schemas'
import { marketsCopy } from '../copy'
import { releaseKind } from '../engine/release-kind'
import { releaseName } from '../engine/release-name'
import { openingText, placeOf, waitText } from '../engine/words'
import { useCalendar } from '../hooks/use-economy'

const copy = marketsCopy.detail
const DAY_MS = 86_400_000
const SHOWN = 6

export const TopNews = ({
	releases,
	minutes,
}: {
	releases: NonNullable<MarketDetail['topReleases']>
	minutes: number
}) => {
	const kinds = new Map<string, (typeof releases)[number]>()
	for (const release of releases) {
		const key = `${release.subject}|${releaseKind(release.title)}`
		if (!kinds.has(key)) kinds.set(key, release)
	}
	const shown = [...kinds.values()].slice(0, SHOWN)
	const largest = Math.max(1, ...shown.map(({ ratio }) => ratio))
	return (
		<div className="flex flex-col gap-3">
			<p className="text-sm text-pretty text-muted-foreground">{copy.newsHint(minutes)}</p>
			{releases.length === 0 && <p className="text-muted-foreground">{copy.noTop}</p>}
			<ul className="flex flex-col gap-2.5">
				{shown.map(({ title, subject, ratio, cases }) => (
					<li key={`${subject}${title}`} className="flex flex-col gap-1 text-sm">
						<span className="flex items-baseline justify-between gap-3">
							<span className="min-w-0 truncate" title={title}>
								<span className="text-muted-foreground">{placeOf(subject)}</span>{' '}
								{releaseName(title)}
							</span>
							<span className="shrink-0 text-xs text-muted-foreground">
								{copy.cases(cases)}
							</span>
						</span>
						<span className="flex items-center gap-2">
							<span
								aria-hidden="true"
								className="h-1.5 rounded-r-[4px] bg-foreground/50"
								style={{ width: `${(ratio / largest) * 55}%` }}
							/>
							<span className="text-xs">{copy.times(ratio.toFixed(1))}</span>
						</span>
					</li>
				))}
			</ul>
		</div>
	)
}

export const UpcomingNews = ({
	marketId,
	subjects,
	now,
}: {
	marketId: string
	subjects: string
	now: number
}) => {
	const [from] = useState(() => new Date())
	const calendar = useCalendar({
		from: from.toISOString(),
		to: new Date(from.getTime() + 7 * DAY_MS).toISOString(),
		minImportance: 2,
		subjects,
	})
	const coming = (calendar.data ?? []).filter(({ scheduledAt }) => Date.parse(scheduledAt) > now)
	return (
		<div className="flex flex-col gap-3">
			{calendar.isSuccess && coming.length === 0 && (
				<p className="text-muted-foreground">{copy.noUpcoming}</p>
			)}
			<ul className="flex flex-col divide-y">
				{coming.slice(0, SHOWN).map((entry) => {
					const at = Date.parse(entry.scheduledAt)
					return (
						<li key={entry.id}>
							<Link
								to="/economy"
								search={{ release: entry.id }}
								className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-baseline gap-3 rounded-sm py-2 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
							>
								<span className="font-data text-xs tabular-nums">
									{openingText(at, now)}
								</span>
								<span className="sm:truncate" title={entry.title}>
									<span className="text-muted-foreground">
										{placeOf(entry.subject)}
									</span>{' '}
									{releaseName(entry.title)}
								</span>
								<span className="text-xs text-muted-foreground">
									{waitText(at, now)}
								</span>
							</Link>
						</li>
					)
				})}
			</ul>
			<Button asChild size="sm" variant="outline" className="self-start">
				<Link to="/economy" search={{ market: marketId }}>
					{copy.calendar}
				</Link>
			</Button>
		</div>
	)
}
