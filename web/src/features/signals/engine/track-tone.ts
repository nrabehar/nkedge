import type { TrackStatus } from '../api/signals-api'

export const TRACK_FILL: Record<TrackStatus, string> = {
	qualifying: 'bg-info',
	waiting: 'bg-warning/60',
	rejected: 'bg-muted-foreground/60',
	live: 'bg-up',
	suspended: 'bg-warning',
	failed: 'bg-down',
	retired: 'bg-muted-foreground/30',
}
