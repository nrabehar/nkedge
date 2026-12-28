import { Status, type StatusLevel } from '@ui/status'

import type { TrackStatus } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'

const LEVEL: Record<TrackStatus, StatusLevel> = {
	live: 'success',
	trial: 'fine',
	qualifying: 'fine',
	waiting: 'fine',
	rejected: 'fine',
	suspended: 'warning',
	failed: 'critical',
	retired: 'off',
}

export const TrackStatusBadge = ({ status }: { status: TrackStatus }) => (
	<Status
		level={LEVEL[status]}
		className={
			status === 'live'
				? 'font-medium whitespace-nowrap text-foreground'
				: 'whitespace-nowrap'
		}
	>
		{copy.statuses[status]}
	</Status>
)
