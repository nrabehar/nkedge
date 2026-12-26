import { cn } from '$/cn'

import { signalsCopy as copy } from '../copy'
import type { StreamState } from '../hooks/use-signal-stream'

const DOT: Record<StreamState, string> = {
	off: 'bg-muted-foreground/40',
	connecting: 'bg-muted-foreground',
	live: 'bg-up beacon',
	retrying: 'bg-warning',
}

export const StreamBeacon = ({ state }: { state: StreamState }) => (
	<output className="inline-flex items-center gap-1.5 font-data text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
		<span aria-hidden="true" className={cn('relative size-1.5 rounded-full', DOT[state])} />
		{copy.panel.stream[state]}
	</output>
)
