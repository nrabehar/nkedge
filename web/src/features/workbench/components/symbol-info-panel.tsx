import { useEffect, useState } from 'react'

import { useLanguage } from '@/shared/i18n'
import { cn } from '$/cn'
import { ProviderLogo } from '@ui/provider-logo'

import type { Instrument } from '../api/chart-api'
import { quoteCurrency } from '../engine/currencies'
import { formatPrice, formatVolume, groupedNumber } from '../engine/format'
import { hoursLines } from '../engine/trading-hours'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { marketStatus, sessionKindOf } from '../engine/symbol-info'
import type { SymbolStats } from '../engine/symbol-info'
import { useWorkbenchCopy } from '../locales'

type SymbolInfoPanelProps = {
	instrument: Instrument | undefined
	stats: SymbolStats | undefined
	digits: number
}

const Row = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
	<div className="flex items-center justify-between gap-3 px-3 py-1 text-sm">
		<span className="text-muted-foreground">{label}</span>
		<span className={cn('text-right font-mono', tone)}>{value}</span>
	</div>
)

export const SymbolInfoPanel = ({ instrument, stats, digits }: SymbolInfoPanelProps) => {
	const { symbolInfo: copy } = useWorkbenchCopy()
	const [now, setNow] = useState(() => new Date())
	const { current: locale } = useLanguage()
	const details = useInstrumentDetails(instrument?.id).data

	useEffect(() => {
		const timer = window.setInterval(() => setNow(new Date()), 60_000)
		return () => window.clearInterval(timer)
	}, [])

	if (!instrument) {
		return (
			<aside aria-label={copy.title} className="flex h-full w-72 shrink-0 flex-col border-l">
				<h2 className="border-b px-3 py-2 text-sm font-semibold">{copy.title}</h2>
				<p className="p-4 text-sm text-muted-foreground">{copy.empty}</p>
			</aside>
		)
	}
	const kind = sessionKindOf(instrument.type)
	const status =
		details && details.status !== 'unknown' ? details.status : marketStatus(kind, now)
	const lines = details ? hoursLines(details.sessions, locale) : []
	const tone =
		stats === undefined || stats.change === 0
			? undefined
			: stats.change > 0
				? 'text-[var(--color-up)]'
				: 'text-[var(--color-down)]'
	const sign = stats && stats.change > 0 ? '+' : ''
	return (
		<aside aria-label={copy.title} className="flex h-full w-72 shrink-0 flex-col border-l">
			<h2 className="border-b px-3 py-2 text-sm font-semibold">{copy.title}</h2>
			<div className="min-h-0 flex-1 overflow-y-auto pb-2">
				<div className="border-b px-3 py-2">
					<div className="text-base font-semibold">{instrument.symbol}</div>
					<div className="text-xs text-muted-foreground">{instrument.name}</div>
				</div>
				<Row label={copy.type} value={instrument.type} />
				<div className="flex items-center justify-between gap-3 px-3 py-1 text-sm">
					<span className="text-muted-foreground">{copy.source}</span>
					<span className="flex items-center gap-2 text-right font-mono">
						<ProviderLogo label={instrument.source} logo={instrument.logo} />
						{instrument.source}
					</span>
				</div>
				<Row
					label={copy.currency}
					value={details?.currency ?? quoteCurrency(instrument.symbol)}
				/>
				<Row label={copy.marketStatus} value={copy.status[status]} />
				{lines.length > 0 ? (
					<div className="flex justify-between gap-3 px-3 py-1 text-sm">
						<span className="text-muted-foreground">{copy.hours}</span>
						<span className="flex flex-col items-end font-mono text-xs">
							{lines.map((line) => (
								<span key={line.days}>
									{line.days} {line.ranges}
								</span>
							))}
							{details?.timezone && (
								<span className="text-muted-foreground">{details.timezone}</span>
							)}
						</span>
					</div>
				) : (
					<Row label={copy.hours} value={copy.sessions[kind]} />
				)}
				<div className="mt-2 border-t px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">
					{copy.last24h}
				</div>
				{stats ? (
					<>
						<Row label={copy.price} value={formatPrice(stats.last, digits)} />
						<Row
							label={copy.change}
							tone={tone}
							value={`${sign}${groupedNumber(stats.change, digits)} (${sign}${stats.percent.toFixed(2)}%)`}
						/>
						<Row label={copy.high} value={formatPrice(stats.high, digits)} />
						<Row label={copy.low} value={formatPrice(stats.low, digits)} />
						<Row label={copy.volume} value={formatVolume(stats.volume)} />
					</>
				) : (
					<p className="px-3 py-2 text-sm text-muted-foreground">{copy.noData}</p>
				)}
			</div>
		</aside>
	)
}
