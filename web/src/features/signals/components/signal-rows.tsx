import { IconChevronRight } from '@tabler/icons-react'

import { frameName } from '#/analysis'
import { cn } from '$/cn'

import type { Signal } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { formatPercent, toneOf } from '../engine/signal-format'
import { heldFor } from '../engine/signal-outcome'

const moment = new Intl.DateTimeFormat(undefined, {
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit',
})

type SignalRowsProps = {
	signals: readonly Signal[]
	practice: boolean
	onOpen: (signal: Signal) => void
}

export const SignalRows = ({ signals, practice, onOpen }: SignalRowsProps) => (
	<ul className="divide-y border-y">
		{signals.map((signal) => {
			const words = practice ? signalsCopy.bets : signalsCopy.advice
			const held = heldFor(signal)
			const ended = signal.exitReason
				? (signalsCopy.exits[signal.exitReason] ?? signal.exitReason)
				: signalsCopy.states[signal.state]
			return (
				<li key={signal.id}>
					<button
						type="button"
						onClick={() => onOpen(signal)}
						className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 px-3 py-3 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_5rem_auto]"
					>
						<span className="flex min-w-0 flex-col">
							<span className="truncate font-medium">
								{practice ? (
									words[signal.side]
								) : (
									<span
										className={signal.side === 'long' ? 'text-up' : 'text-down'}
									>
										{words[signal.side]}
									</span>
								)}{' '}
								{signal.symbol}
							</span>
							<span className="truncate text-xs text-muted-foreground">
								{moment.format(new Date(signal.signaledAt))}
							</span>
						</span>
						<span className="truncate text-muted-foreground max-sm:hidden">
							{signal.model}, {frameName(signal.resolution)}
						</span>
						<span className="truncate text-muted-foreground max-sm:hidden">
							{held ? signalsCopy.results.endedAfter(ended ?? '', held) : ended}
						</span>
						<span
							className={cn(
								'text-right font-data font-medium',
								toneOf(signal.resultPercent),
							)}
						>
							{formatPercent(signal.resultPercent)}
						</span>
						<IconChevronRight
							aria-hidden="true"
							className="size-4 text-muted-foreground"
						/>
					</button>
				</li>
			)
		})}
	</ul>
)
