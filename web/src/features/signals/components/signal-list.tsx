import { useState } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { formatRelative } from '#/auth'

import type { Signal } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'
import type { SignalGroup } from '../engine/panel-groups'
import { SignalTicket } from './signal-ticket'

type SignalListProps = {
	groups: readonly SignalGroup[]
	known: readonly Signal[]
	activeInstrumentId: string | undefined
	onShow: (signal: Signal) => void
	onExplain: (signal: Signal) => void
}

export const SignalList = ({
	groups,
	known,
	activeInstrumentId,
	onShow,
	onExplain,
}: SignalListProps) => {
	const [baseline] = useState(() => new Set(known.map((signal) => signal.id)))
	const now = useNow(30_000)
	return (
		<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
			{groups.map((group) => (
				<section key={group.key} aria-label={group.label}>
					<h3 className="sticky top-0 z-10 flex items-center justify-between bg-background/90 px-3 pt-3 pb-1.5 font-data text-[10px] tracking-[0.12em] text-muted-foreground uppercase backdrop-blur-sm">
						{group.label}
						<span className="tabular-nums">{group.signals.length}</span>
					</h3>
					<ul>
						{group.signals.map((signal) => (
							<li
								key={signal.id}
								data-arrive={baseline.has(signal.id) ? undefined : signal.side}
								className="arrive-flash relative"
							>
								<span
									aria-hidden="true"
									className={cn(
										'absolute inset-y-2 left-0 w-0.5 rounded-full',
										signal.side === 'long' ? 'bg-up' : 'bg-down',
										signal.instrumentId === activeInstrumentId
											? 'opacity-100'
											: 'opacity-40',
									)}
								/>
								<button
									type="button"
									title={copy.panel.show(signal.symbol, signal.resolution)}
									onClick={() => onShow(signal)}
									className="flex w-full px-3 py-2.5 text-left outline-none transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted active:bg-muted"
								>
									<SignalTicket
										signal={signal}
										age={formatRelative(new Date(signal.signaledAt), now)}
									/>
								</button>
								<button
									type="button"
									aria-label={copy.panel.explainOne(signal.symbol)}
									onClick={() => onExplain(signal)}
									className="mb-2 ml-9 rounded-sm text-xs text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
								>
									{copy.panel.explain}
								</button>
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	)
}
