import type { Track } from '../api/signals-api'
import { signalsCopy } from '../copy'

const copy = signalsCopy.track

export const TrialProgress = ({ review }: { review: NonNullable<Track['review']> }) => (
	<div className="flex flex-col gap-1.5 text-sm">
		<progress
			aria-label={copy.trial}
			value={review.done}
			max={review.needed}
			className="h-1.5 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-foreground [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-foreground"
		/>
		<p className="text-pretty text-muted-foreground">
			{copy.trialCount(review.done, review.needed)}
		</p>
	</div>
)
