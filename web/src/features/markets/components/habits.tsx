import { cn } from '$/cn'

import type { Profile } from '../api/schemas'
import { marketsCopy } from '../copy'
import { hourText, liveliest, localHours } from '../engine/habits'
import { percentText, sizeText } from '../engine/numbers'
import { Hint } from './hint'

const copy = marketsCopy.detail
const weekdayName = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' })
const monthName = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' })
const monthShort = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const dayText = (day: number) => weekdayName.format(Date.UTC(2024, 0, day === 0 ? 7 : day))
const monthDate = (month: number) => Date.UTC(2024, month, 1)

export const HourChart = ({ profile, now }: { profile: Profile; now: number }) => {
	const hours = localHours(profile.hours, now)
	const largest = Math.max(...hours.map(({ range }) => range ?? 0), Number.EPSILON)
	const best = liveliest(hours)
	return (
		<div className="flex flex-col gap-3">
			<p className="text-sm text-pretty text-muted-foreground">
				{profile.dayRange !== null && `${copy.usualDay(sizeText(profile.dayRange))} `}
				{best && copy.best(hourText(best.from), hourText(best.to))} {copy.hourHint}
			</p>
			<ol className="flex h-32 items-end gap-0.5">
				{hours.map(({ hour, range, cases, current }) => {
					const text =
						range === null
							? copy.hourClosed(hourText(hour))
							: copy.hour(
									hourText(hour),
									hourText((hour + 1) % 24),
									sizeText(range),
									cases,
								)
					return (
						<li key={hour} className="h-full min-w-0 flex-1">
							<Hint text={text}>
								<button
									type="button"
									className="group flex h-full w-full cursor-default items-end rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<span className="sr-only">{text}</span>
									<span
										aria-hidden="true"
										className={cn(
											'w-full rounded-t-[4px]',
											current
												? 'bg-foreground'
												: 'bg-foreground/35 group-hover:bg-foreground/60',
										)}
										style={{ height: `${((range ?? 0) / largest) * 100}%` }}
									/>
								</button>
							</Hint>
						</li>
					)
				})}
			</ol>
			<div
				aria-hidden="true"
				className="flex justify-between border-t pt-1 font-data text-xs text-muted-foreground"
			>
				{[0, 6, 12, 18].map((hour) => (
					<span key={hour} className="flex-1">
						{hourText(hour)}
					</span>
				))}
			</div>
		</div>
	)
}

export const WeekdayChart = ({ weekdays }: { weekdays: Profile['weekdays'] }) => {
	const largest = Math.max(...weekdays.map(({ range }) => range), Number.EPSILON)
	return (
		<div className="flex flex-col gap-2">
			<h3 className="text-sm font-medium">{copy.weekdays}</h3>
			<ul className="flex flex-col gap-1">
				{weekdays.map(({ day, range, up, cases }) => (
					<Hint key={day} text={copy.weekday(dayText(day), sizeText(range), up, cases)}>
						<li className="grid grid-cols-[6rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
							<span className="text-muted-foreground">{dayText(day)}</span>
							<span aria-hidden="true" className="h-2">
								<span
									className="block h-full rounded-r-[4px] bg-foreground/45"
									style={{ width: `${(range / largest) * 100}%` }}
								/>
							</span>
							<span className="text-right font-data tabular-nums">
								{sizeText(range)}
							</span>
						</li>
					</Hint>
				))}
			</ul>
		</div>
	)
}

export const MonthChart = ({ months }: { months: Profile['months'] }) => {
	if (months.length === 0) return <p className="text-muted-foreground">{copy.tooShort}</p>
	const largest = Math.max(...months.map(({ typical }) => Math.abs(typical)), Number.EPSILON)
	const steady = months.filter(({ clear }) => clear)
	return (
		<div className="flex flex-col gap-3">
			<p className="text-sm text-pretty text-muted-foreground">
				{copy.monthHint(Math.max(...months.map(({ years }) => years)))}{' '}
				{steady.length > 0
					? copy.clear(
							steady
								.map(({ month }) => monthName.format(monthDate(month)))
								.join(', '),
						)
					: copy.noClear}
			</p>
			<ol className="flex gap-1">
				{months.map(({ month, typical, up, years, clear }) => {
					const text = copy.month(
						monthName.format(monthDate(month)),
						percentText(typical, 1),
						up,
						years,
					)
					const size = `${(Math.abs(typical) / largest) * 100}%`
					return (
						<li key={month} className="min-w-0 flex-1">
							<Hint text={text}>
								<button
									type="button"
									className={cn(
										'flex w-full cursor-default flex-col items-stretch gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
										!clear && 'opacity-55 hover:opacity-100',
									)}
								>
									<span className="sr-only">{text}</span>
									<span
										aria-hidden="true"
										className="flex h-16 items-end border-b border-border"
									>
										{typical > 0 && (
											<span
												className="w-full rounded-t-[4px] bg-up"
												style={{ height: size }}
											/>
										)}
									</span>
									<span
										aria-hidden="true"
										className="-mt-1 flex h-16 items-start"
									>
										{typical < 0 && (
											<span
												className="w-full rounded-b-[4px] bg-down"
												style={{ height: size }}
											/>
										)}
									</span>
									<span
										aria-hidden="true"
										className={cn(
											'text-center text-xs max-sm:text-[10px]',
											clear ? 'font-medium' : 'text-muted-foreground',
										)}
									>
										{monthShort.format(monthDate(month))}
									</span>
									<span
										aria-hidden="true"
										className="text-center font-data text-[11px] text-muted-foreground tabular-nums max-sm:hidden"
									>
										{up}/{years}
									</span>
								</button>
							</Hint>
						</li>
					)
				})}
			</ol>
		</div>
	)
}
