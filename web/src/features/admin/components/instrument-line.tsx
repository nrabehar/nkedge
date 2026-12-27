import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Status, type StatusLevel } from '@ui/status'

import type { AdminTarget } from '../api/admin-api'
import type { TargetState } from '../engine/collection'
import { chartTarget, summaryOf, type SeriesSummary } from '../engine/market'
import { cellId, formatChange, formatPrice, movementOf } from '../engine/signal'
import { useHistory } from '../hooks/use-admin'
import { adminCopy, fill } from '../copy'
import { Trace } from './trace'

const copy = adminCopy.market

const LEVEL: Record<SeriesSummary['kind'], StatusLevel> = {
	off: 'off',
	waiting: 'busy',
	behind: 'warning',
	loading: 'busy',
	current: 'fine',
}

const CELL: Record<TargetState, string> = {
	ok: 'bg-secondary text-foreground/80',
	lagging: 'bg-warning/15 text-warning',
	pending: 'bg-info/10 text-info',
	backfilling: 'bg-info/15 text-info',
	disabled: 'bg-muted text-muted-foreground line-through',
}

export const MarketStatus = ({ series }: { series: readonly AdminTarget[] }) => {
	const summary = summaryOf(series)
	const values = {
		count: 'count' in summary ? summary.count : 0,
		lag: 'lag' in summary ? summary.lag : '',
	}
	return <Status level={LEVEL[summary.kind]}>{fill(copy[summary.kind], values)}</Status>
}

const ResolutionStrip = ({
	symbol,
	series,
}: {
	symbol: string
	series: readonly AdminTarget[]
}) => (
	<ul aria-label={fill(copy.series, { symbol })} className="flex gap-0.5">
		{series.map((target) => (
			<li key={target.id} className="min-w-0 flex-1">
				<Link
					id={cellId(target.id)}
					to="."
					search={(previous) => ({ ...previous, series: target.id })}
					state={{ overlay: true }}
					resetScroll={false}
					title={adminCopy.monitor.states[target.state]}
					aria-label={`${target.resolution}: ${adminCopy.monitor.states[target.state]}`}
					className={cn(
						'flex h-7 items-center justify-center font-data text-[0.7rem] transition-[filter] outline-none first:rounded-l-md hover:brightness-125 focus-visible:ring-2 focus-visible:ring-ring',
						CELL[target.state],
					)}
				>
					{target.resolution}
				</Link>
			</li>
		))}
	</ul>
)

const Quote = ({ target }: { target: AdminTarget }) => {
	const history = useHistory(target)
	const closes = history.data?.map((point) => point.close)
	const movement = closes ? movementOf(closes) : undefined
	const rising = (movement?.ratio ?? 0) >= 0
	return (
		<>
			<Trace
				values={history.isError ? [] : closes}
				tone={rising ? 'up' : 'down'}
				className="hidden h-12 w-full sm:block"
			/>
			<span className="flex flex-col items-end">
				<span className="font-data text-lg leading-tight font-medium">
					{movement ? formatPrice(movement.last) : '—'}
				</span>
				{movement && (
					<span className={cn('font-data text-xs', rising ? 'text-up' : 'text-down')}>
						{formatChange(movement.ratio)}
					</span>
				)}
			</span>
		</>
	)
}

export const InstrumentLine = ({
	instrument,
	series,
	action,
}: {
	instrument: { symbol: string; name: string; type: string }
	series: readonly AdminTarget[]
	action?: ReactNode
}) => {
	const target = chartTarget(series)
	return (
		<li className="grid gap-x-8 gap-y-4 px-5 py-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 sm:grid-cols-[minmax(0,1fr)_9rem_6.5rem]">
				<span className="flex min-w-0 items-center gap-3">
					<InstrumentIcon instrument={instrument} className="size-9" />
					<span className="flex min-w-0 flex-col">
						<span className="font-medium">{instrument.symbol}</span>
						<span className="truncate text-sm text-muted-foreground">
							{instrument.name}
						</span>
					</span>
				</span>
				{target ? <Quote target={target} /> : <span className="sm:col-span-2" />}
			</div>
			<div className="flex items-center gap-3">
				<div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
					<ResolutionStrip symbol={instrument.symbol} series={series} />
					<MarketStatus series={series} />
				</div>
				{action}
			</div>
		</li>
	)
}
