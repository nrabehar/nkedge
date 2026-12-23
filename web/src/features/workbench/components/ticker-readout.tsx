import { NkChevronDown } from '@/shared/icons'
import { useEffect, useRef, useState } from 'react'

import { cn } from '$/cn'
import { InstrumentIcon } from '@ui/instrument-icon'

import type { Instrument } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { previousDayClose } from '../engine/day-change'
import { formatChange, formatPrice, priceDigits } from '../engine/format'
import type { MarketStatus } from '../hooks/use-instruments'
import { workbenchCopy } from '../copy'

const TREND = {
	up: 'text-up',
	down: 'text-down',
	flat: 'text-muted-foreground',
} as const

const LED = {
	open: 'bg-up shadow-[0_0_0_3px_color-mix(in_oklab,var(--up)_22%,transparent)]',
	closed: 'bg-down shadow-[0_0_0_3px_color-mix(in_oklab,var(--down)_22%,transparent)]',
	unknown: 'bg-muted-foreground',
} as const

type Tick = { direction: 'up' | 'down'; serial: number } | undefined

const useTick = (price: number | undefined): Tick => {
	const last = useRef(price)
	const [tick, setTick] = useState<Tick>(undefined)
	useEffect(() => {
		const before = last.current
		last.current = price
		if (price === undefined || before === undefined || price === before) return
		setTick((current) => ({
			direction: price > before ? 'up' : 'down',
			serial: (current?.serial ?? 0) + 1,
		}))
	}, [price])
	return tick
}

export function TickerReadout({
	instrument,
	bars,
	precision,
	timezone,
	status,
	showPrice,
	showStatus,
	onSearch,
}: {
	instrument: Instrument | undefined
	bars: readonly Bar[]
	precision: number | null
	timezone: string
	status: MarketStatus | undefined
	showPrice: boolean
	showStatus: boolean
	onSearch: () => void
}) {
	const copy = workbenchCopy.readout
	const last = bars.at(-1)
	const digits = precision ?? priceDigits(last?.close)
	const reference = previousDayClose(bars, undefined, timezone)
	const change = last ? formatChange(last.close, reference, digits) : undefined
	const tick = useTick(last?.close)
	const market = status ?? 'unknown'

	return (
		<div className="flex min-w-0 items-center gap-3">
			<button
				type="button"
				onClick={onSearch}
				aria-label={copy.change(instrument?.symbol)}
				aria-haspopup="dialog"
				className="group flex min-w-0 items-center gap-2.5 rounded-md py-1 pr-2 pl-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
			>
				{instrument ? (
					<InstrumentIcon instrument={instrument} className="size-7 shrink-0" />
				) : (
					<span
						aria-hidden
						className="size-7 shrink-0 rounded-full border border-dashed"
					/>
				)}
				<span className="flex min-w-0 flex-col leading-tight">
					<span className="flex items-center gap-1 text-sm font-semibold tracking-tight [font-stretch:112.5%]">
						{instrument?.symbol ?? copy.choose}
						<NkChevronDown
							aria-hidden
							className="size-3.5 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-y-px motion-reduce:transition-none"
						/>
					</span>
					{instrument && (
						<span className="truncate text-[11px] text-muted-foreground">
							{[instrument.name, instrument.source].filter(Boolean).join(' · ')}
						</span>
					)}
				</span>
			</button>
			{showPrice && last && (
				<div className="flex shrink-0 items-baseline gap-2.5 font-data whitespace-nowrap tabular-nums">
					<span className="sr-only">
						{copy.price(formatPrice(last.close, digits), change?.text)}
					</span>
					<span
						aria-hidden
						key={tick?.serial}
						data-tick={tick?.direction}
						className="tick-flash rounded-sm px-1 text-lg leading-none font-semibold tracking-tight"
					>
						{formatPrice(last.close, digits)}
					</span>
					{change && (
						<span
							aria-hidden
							className={cn('text-xs font-medium', TREND[change.direction])}
						>
							{change.text}
						</span>
					)}
				</div>
			)}
			{showStatus && instrument && (
				<span className="hidden shrink-0 items-center gap-2 text-[11px] whitespace-nowrap text-muted-foreground xl:flex">
					<span aria-hidden className={cn('size-1.5 rounded-full', LED[market])} />
					{copy.market[market]}
				</span>
			)}
		</div>
	)
}
