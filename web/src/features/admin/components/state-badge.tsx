import { cn } from '$/cn'

import type { TargetState } from '../engine/collection'
import { adminCopy as copy } from '../copy'
import { STATE_FILL } from './state-tone'

export const StateDot = ({ state, className }: { state: TargetState; className?: string }) => (
	<span
		aria-hidden="true"
		className={cn('size-2 shrink-0 rounded-full', STATE_FILL[state], className)}
	/>
)

export const StateBadge = ({ state }: { state: TargetState }) => (
	<span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
		<StateDot state={state} />
		{copy.monitor.states[state]}
	</span>
)
