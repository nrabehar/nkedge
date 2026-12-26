import { IconArrowDownRight, IconArrowUpRight } from '@tabler/icons-react'

import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'

import type { Signal } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'
import { riskLadder } from '../engine/risk-ladder'
import { formatPercent, toneOf } from '../engine/signal-format'
import { RiskLadderBar } from './risk-ladder-bar'
import { SignalMarkers } from './signal-markers'

const VOID_STATES = new Set(['cancelled', 'withdrawn', 'abandoned'])

const stateText = (signal: Signal): string => {
	const state = copy.states[signal.state] ?? signal.state
	if (VOID_STATES.has(signal.state) || !signal.exitReason) return state
	return copy.exits[signal.exitReason] ?? signal.exitReason
}

const Outcome = ({ signal, age }: { signal: Signal; age: string }) => {
	if (VOID_STATES.has(signal.state)) {
		return signal.resultPercent === null ? null : (
			<s className="font-data text-[11px] text-muted-foreground tabular-nums">
				{formatPercent(signal.resultPercent)}
			</s>
		)
	}
	if (signal.resultPercent !== null) {
		return (
			<span
				className={cn(
					'font-data text-base leading-none font-medium tabular-nums',
					toneOf(signal.resultPercent),
				)}
			>
				{formatPercent(signal.resultPercent)}
			</span>
		)
	}
	return <span className="font-data text-[11px] text-muted-foreground tabular-nums">{age}</span>
}

type SignalTicketProps = { signal: Signal; age: string }

export const SignalTicket = ({ signal, age }: SignalTicketProps) => {
	const long = signal.side === 'long'
	const Arrow = long ? IconArrowUpRight : IconArrowDownRight
	const reward = riskLadder(signal)?.reward
	const finished = signal.state !== 'open' && signal.state !== 'pending'
	return (
		<span className={cn('flex min-w-0 flex-1 flex-col gap-2', finished && 'opacity-70')}>
			<span className="flex items-start gap-2">
				<Arrow
					aria-hidden="true"
					className={cn('mt-0.5 size-4 shrink-0', long ? 'text-up' : 'text-down')}
				/>
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="flex items-baseline gap-1.5">
						<span className="sr-only">{copy.sides[signal.side]}</span>
						<span className="truncate font-data text-sm font-semibold tracking-tight">
							{signal.symbol}
						</span>
						<span className="font-data text-[10px] text-muted-foreground">
							{signal.resolution}
						</span>
						<SignalMarkers signal={signal} />
					</span>
					<span className="truncate text-[11px] text-muted-foreground">
						{copy.panel.joined(signal.model, stateText(signal))}
					</span>
				</span>
				<span className="flex flex-col items-end gap-1">
					<Outcome signal={signal} age={age} />
					{reward !== undefined && !finished && (
						<span
							title={copy.panel.rewardHint}
							className="font-data text-[10px] text-muted-foreground tabular-nums"
						>
							{copy.panel.reward(
								formatDecimal(String(reward), { maximumFractionDigits: 1 }),
							)}
						</span>
					)}
				</span>
			</span>
			<span className="pl-6">
				<RiskLadderBar signal={signal} />
			</span>
		</span>
	)
}
