import { cn } from '$/cn'

import type { TrackStatus } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'
import { TRACK_FILL } from '../engine/track-tone'

export const StatusDot = ({ status }: { status: TrackStatus }) => (
	<span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', TRACK_FILL[status])} />
)

export const TrackStatusBadge = ({ status }: { status: TrackStatus }) => (
	<span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
		<StatusDot status={status} />
		{copy.statuses[status]}
	</span>
)
