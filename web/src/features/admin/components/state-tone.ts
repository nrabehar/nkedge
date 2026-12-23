import type { TargetState } from '../engine/collection'
import type { TraceTone } from './trace'

export const STATE_TONE: Record<TargetState, TraceTone> = {
	lagging: 'warning',
	pending: 'warning',
	backfilling: 'info',
	ok: 'plain',
	disabled: 'idle',
}

export const STATE_FILL: Record<TargetState, string> = {
	lagging: 'bg-warning',
	pending: 'bg-warning/60',
	backfilling: 'bg-info',
	ok: 'bg-up',
	disabled: 'bg-muted-foreground/40',
}
