import { signalsCopy as copy } from '../copy'
import { statusMix } from '../engine/status-mix'

export const StatusStrip = ({ counts }: { counts: Readonly<Record<string, number>> }) => {
	const mix = statusMix(counts)
	if (mix.length === 0) {
		return <span className="text-sm text-muted-foreground">{copy.models.noTracks}</span>
	}
	return (
		<span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
			{mix.map((part) => (
				<span key={part.status}>
					<span className="font-data text-foreground">{part.count}</span>{' '}
					{copy.statuses[part.status].toLowerCase()}
				</span>
			))}
		</span>
	)
}
