import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { workbenchCopy } from '../copy'
import { formatMoney, formatPercent } from '../engine/format-stats'
import type { Outcome } from '../engine/paper-size'

const copy = workbenchCopy.paper

const percentText = (percent: number): string => `${String(Number(percent.toFixed(2)))}%`

export const RiskField = ({
	value,
	onChange,
}: {
	value: number
	onChange: (value: number) => void
}) => {
	const [draft, setDraft] = useState<string>()
	const commit = () => {
		const parsed = Number(draft)
		setDraft(undefined)
		if (!draft?.trim() || !Number.isFinite(parsed)) return
		const next = Math.min(Math.max(parsed, 0.01), 100)
		if (next !== value) onChange(next)
	}
	return (
		<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
			{copy.ticket.risk}
			<span className="relative">
				<Input
					inputMode="decimal"
					className="pr-7"
					value={draft ?? String(value)}
					onChange={(event) => setDraft(event.target.value)}
					onBlur={commit}
					onKeyDown={(event) => {
						if (event.key === 'Enter') commit()
					}}
				/>
				<span
					aria-hidden
					className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center"
				>
					%
				</span>
			</span>
		</label>
	)
}

const Line = ({
	label,
	amount,
	tone,
	detail,
}: {
	label: string
	amount: string
	tone: string
	detail: string | undefined
}) => (
	<span className="flex flex-wrap items-baseline gap-x-2">
		<span className="text-muted-foreground">{label}</span>
		<span className={`font-data ${tone}`}>{amount}</span>
		{detail && <span className="text-muted-foreground">{detail}</span>}
	</span>
)

export const TicketOutcome = ({
	outcome,
	currency,
	percent,
	wrongSide,
	capped,
	onResize,
}: {
	outcome: Outcome | undefined
	currency: string
	percent: number
	wrongSide: boolean
	capped: boolean
	onResize: (() => void) | undefined
}) => {
	const { loss, lossPercent, lossFees, gain, ratio } = outcome ?? {}
	return (
		<div
			aria-live="polite"
			className="flex min-h-6 w-full flex-wrap items-center gap-x-6 gap-y-1 text-sm"
		>
			{wrongSide && <p className="text-down">{copy.rejections.levels}</p>}
			{!wrongSide && loss === undefined && (
				<p className="text-muted-foreground">{copy.ticket.noStop(percentText(percent))}</p>
			)}
			{loss !== undefined && (
				<Line
					label={copy.ticket.loss}
					amount={`${formatMoney(-loss)} ${currency}`}
					tone="text-down"
					detail={
						lossPercent === undefined
							? undefined
							: copy.ticket.ofAccount(
									formatPercent(lossPercent / 100),
									lossFees ? formatMoney(lossFees) : undefined,
								)
					}
				/>
			)}
			{gain !== undefined && (
				<Line
					label={copy.ticket.gain}
					amount={`${gain > 0 ? '+' : ''}${formatMoney(gain)} ${currency}`}
					tone={gain > 0 ? 'text-up' : 'text-down'}
					detail={
						ratio === undefined || ratio <= 0
							? undefined
							: copy.ticket.ratio(ratio.toFixed(ratio < 1 ? 2 : 1))
					}
				/>
			)}
			{capped && <p className="text-muted-foreground">{copy.ticket.capped}</p>}
			{onResize && (
				<Button variant="link" size="sm" className="h-auto p-0" onClick={onResize}>
					{copy.ticket.resize(percentText(percent))}
				</Button>
			)}
		</div>
	)
}
