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
		<StateDot state={state} className={cn(state === 'ok' && 'led-live text-up')} />
		{copy.monitor.states[state]}
	</span>
)

export const Led = ({
	tone,
	live = false,
	className,
}: {
	tone: 'up' | 'warning' | 'down' | 'idle'
	live?: boolean
	className?: string
}) => (
	<span
		aria-hidden="true"
		className={cn(
			'inline-block size-2 shrink-0 rounded-full bg-current',
			tone === 'up' && 'text-up',
			tone === 'warning' && 'text-warning',
			tone === 'down' && 'text-down',
			tone === 'idle' && 'text-muted-foreground/50',
			live && 'led-live',
			className,
		)}
	/>
)

export const EnabledBadge = ({
	enabled,
	on,
	off,
}: {
	enabled: boolean
	on: string
	off: string
}) => (
	<span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
		<Led tone={enabled ? 'up' : 'idle'} />
		{enabled ? on : off}
	</span>
)
