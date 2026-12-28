import { cn } from '$/cn'

import type { Release } from '../api/economy-api'
import { economyCopy as copy } from '../economy-copy'

export const ImportanceMark = ({ importance }: { importance: number }) => {
	const label = copy.importance.levels[importance] ?? copy.importance.levels[0]
	return (
		<span title={label} className="inline-flex shrink-0 items-end gap-0.5">
			<span className="sr-only">{label}</span>
			{[1, 2, 3].map((step) => (
				<span
					key={step}
					aria-hidden="true"
					className={cn(
						'w-1 rounded-full',
						step <= importance ? 'bg-foreground' : 'bg-border',
					)}
					style={{ height: `${3 + step * 3}px` }}
				/>
			))}
		</span>
	)
}

export const SurpriseText = ({ surprise }: { surprise: Release['surprise'] }) =>
	surprise && (
		<span className="text-xs whitespace-nowrap text-muted-foreground">
			{copy.surprise[surprise]}
		</span>
	)
