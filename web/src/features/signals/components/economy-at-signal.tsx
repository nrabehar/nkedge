import { IconArrowDownRight, IconArrowUpRight, IconMinus } from '@tabler/icons-react'

import { analysisCopy, factorReadings, type Lean } from '#/analysis'
import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'
import { Status } from '@ui/status'

import type { FundamentalVerdict, SignalDetail } from '../api/signals-api'
import { signalsCopy } from '../copy'

const copy = signalsCopy.detail
const ICONS = { up: IconArrowUpRight, down: IconArrowDownRight, flat: IconMinus } as const
const TONES: Record<Lean, string> = {
	up: 'text-up',
	down: 'text-down',
	flat: 'text-muted-foreground',
}
const moment = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	hour: '2-digit',
	minute: '2-digit',
})

const figure = (value: number | null, unit: string | null): string =>
	value === null ? signalsCopy.none : `${formatDecimal(String(value))}${unit === '%' ? '%' : ''}`

export const EconomyFactors = ({ verdict }: { verdict: FundamentalVerdict | null }) => {
	if (!verdict) return <p className="text-sm text-muted-foreground">{copy.economyOff}</p>
	const readings = factorReadings(
		Object.entries(verdict.factors).map(([factor, value]) => ({ factor, value })),
	)
	return (
		<div className="flex flex-col gap-2">
			{verdict.blocked && (
				<Status level="warning">
					{verdict.reason === 'blackout'
						? copy.heldForNews(verdict.blackout?.title ?? copy.aRelease)
						: copy.heldAgainst}
				</Status>
			)}
			{readings.length === 0 ? (
				<p className="text-sm text-muted-foreground">{copy.economyUnknown}</p>
			) : (
				<ul className="flex flex-col divide-y">
					{readings.map(({ factor, lean }) => {
						const Icon = ICONS[lean]
						return (
							<li
								key={factor}
								className="flex items-center justify-between gap-3 py-2 text-sm"
							>
								<span className="text-muted-foreground">
									{analysisCopy.factors[factor]}
								</span>
								<span
									className={cn(
										'inline-flex items-center gap-1 font-medium',
										TONES[lean],
									)}
								>
									<Icon aria-hidden="true" className="size-4" />
									{analysisCopy.pushes[lean]}
								</span>
							</li>
						)
					})}
				</ul>
			)}
		</div>
	)
}

export const ReleaseList = ({ releases }: { releases: SignalDetail['releases'] }) =>
	releases.length === 0 ? (
		<p className="text-sm text-muted-foreground">{copy.noRelease}</p>
	) : (
		<ul className="flex flex-col divide-y">
			{releases.map((release) => (
				<li key={release.id} className="flex flex-col gap-0.5 py-2 text-sm">
					<span className="flex items-baseline justify-between gap-3">
						<span className="min-w-0 font-medium">
							{release.subject}, {release.title}
						</span>
						<span className="shrink-0 text-muted-foreground tabular-nums">
							{moment.format(new Date(release.scheduledAt))}
						</span>
					</span>
					<span className="text-muted-foreground">
						{release.actual === null
							? copy.releaseDue(figure(release.forecast, release.unit))
							: copy.releaseOut(
									figure(release.actual, release.unit),
									figure(release.forecast, release.unit),
								)}
					</span>
				</li>
			))}
		</ul>
	)
