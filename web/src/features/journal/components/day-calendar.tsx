import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { PageSection } from '@ui/page-layout'

import type { ResultRow } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, toneOf } from '../engine/format'
import { monthCells } from '../engine/results'

const copy = journalCopy.results
const monthName = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
const dayName = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' })
const weekday = new Intl.DateTimeFormat('en', { weekday: 'short' })
const whole = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 0 })
const fine = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const WEEK = Array.from({ length: 7 }, (_, index) => weekday.format(new Date(2024, 0, 1 + index)))

const monthOf = (iso: string | undefined): Date => {
	const date = iso ? new Date(iso) : new Date()
	return new Date(date.getFullYear(), date.getMonth(), 1)
}

const sizeOf = (value: number): string => (value >= 10 && value < 1000 ? whole : fine).format(value)

const short = (value: number): string =>
	`${value < 0 ? '−' : value > 0 ? '+' : ''}${sizeOf(Math.abs(value))}`

export const DayCalendar = ({
	rows,
	currency,
}: {
	rows: readonly ResultRow[]
	currency: string
}) => {
	const first = monthOf(rows[0]?.exitAt)
	const last = monthOf(rows.at(-1)?.exitAt)
	const [chosen, setMonth] = useState(last)
	const month = chosen < first ? first : chosen > last ? last : chosen
	const cells = useMemo(() => monthCells(rows, month), [rows, month])
	const largest = Math.max(1e-9, ...cells.map((cell) => Math.abs(cell.net)))
	const inside = cells.filter((cell) => cell.inMonth)
	const net = inside.reduce((sum, cell) => sum + cell.net, 0)
	const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))
	return (
		<PageSection
			title={copy.calendar}
			actions={
				<>
					<span className={cn('font-data text-sm tabular-nums', toneOf(net))}>
						{formatMoney(net, currency, { signed: true })}
					</span>
					<Button
						size="icon-sm"
						variant="ghost"
						aria-label={copy.previous}
						disabled={month <= first}
						onClick={() => move(-1)}
					>
						<IconChevronLeft />
					</Button>
					<span aria-live="polite" className="min-w-32 text-center text-sm font-medium">
						{monthName.format(month)}
					</span>
					<Button
						size="icon-sm"
						variant="ghost"
						aria-label={copy.next}
						disabled={month >= last}
						onClick={() => move(1)}
					>
						<IconChevronRight />
					</Button>
				</>
			}
		>
			<div className="grid grid-cols-7 gap-1 text-xs">
				{WEEK.map((name) => (
					<span key={name} aria-hidden="true" className="pb-1 text-muted-foreground">
						{name}
					</span>
				))}
				{cells.map((cell) => {
					const traded = cell.inMonth && cell.trades > 0
					const label = traded
						? `${dayName.format(new Date(`${cell.day}T12:00`))}: ${formatMoney(cell.net, currency, { signed: true })}, ${copy.dayTrades(cell.trades)}`
						: undefined
					return (
						<div
							key={cell.day}
							title={label}
							className={cn(
								'relative isolate flex h-14 flex-col justify-between overflow-hidden rounded-md px-1 py-1 sm:px-1.5',
								cell.inMonth ? 'bg-muted/50' : 'opacity-0',
							)}
						>
							{traded && (
								<span
									aria-hidden="true"
									className={cn(
										'absolute inset-0 -z-10',
										cell.net >= 0 ? 'bg-up' : 'bg-down',
									)}
									style={{
										opacity: 0.06 + (Math.abs(cell.net) / largest) * 0.2,
									}}
								/>
							)}
							<span aria-hidden="true" className="text-muted-foreground tabular-nums">
								{Number(cell.day.slice(-2))}
							</span>
							{traded && (
								<>
									<span className="sr-only">{label}</span>
									<span
										aria-hidden="true"
										className="truncate font-data text-[11px] font-medium sm:text-xs tabular-nums"
									>
										{short(cell.net)}
									</span>
								</>
							)}
						</div>
					)
				})}
			</div>
		</PageSection>
	)
}
