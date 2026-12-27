import { IconChevronRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { formatLevel, type Signal } from '#/signals'
import { cn } from '$/cn'
import { Button } from '@ui/button'

import { homeCopy } from '../copy'

const copy = homeCopy.signals
const SHOWN = 5

export const OpenSignals = ({ signals }: { signals: readonly Signal[] }) => {
	const [all, setAll] = useState(false)
	return (
		<section aria-label={copy.title} className="rounded-xl border bg-card px-6 py-5">
			<h2 className="mb-2 text-lg font-semibold tracking-tight">{copy.title}</h2>
			<ul className="-mx-3 flex flex-col">
				{(all ? signals : signals.slice(0, SHOWN)).map((signal) => (
					<li key={signal.id}>
						<Link
							to="/chart"
							search={{ market: signal.instrumentId }}
							aria-label={copy.open(signal.symbol)}
							className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-3 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span className="font-medium">
								<span
									className={cn(signal.side === 'long' ? 'text-up' : 'text-down')}
								>
									{copy.side[signal.side]}
								</span>{' '}
								{signal.symbol}
							</span>
							<span className="text-sm text-muted-foreground">
								{signal.model}, {signal.resolution}
							</span>
							<span className="ml-auto flex gap-5 text-sm text-muted-foreground">
								<span>
									{copy.stop}{' '}
									<span className="font-data text-foreground">
										{formatLevel(signal.stop, signal.entryPrice)}
									</span>
								</span>
								<span>
									{copy.target}{' '}
									<span className="font-data text-foreground">
										{formatLevel(signal.target, signal.entryPrice)}
									</span>
								</span>
							</span>
							<IconChevronRight
								aria-hidden="true"
								className="size-4 text-muted-foreground"
							/>
						</Link>
					</li>
				))}
			</ul>
			{!all && signals.length > SHOWN && (
				<Button size="sm" variant="outline" className="mt-3" onClick={() => setAll(true)}>
					{copy.more(signals.length)}
				</Button>
			)}
		</section>
	)
}
