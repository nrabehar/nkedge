import { useState } from 'react'

import { cn } from '$/cn'
import { iconFor } from '$/instrument-icon'
import type { IconSubject } from '$/instrument-icon'

const Fallback = ({ label, className }: { label: string; className: string }) => (
	<span
		aria-hidden="true"
		className={cn(
			'inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-[0.55rem] font-semibold text-muted-foreground',
			className,
		)}
	>
		{label.slice(0, 2).toUpperCase()}
	</span>
)

const Picture = ({
	sources,
	label,
	className,
}: {
	sources: readonly string[]
	label: string
	className: string
}) => {
	const [failed, setFailed] = useState(0)
	const source = sources[failed]
	if (!source) return <Fallback label={label} className={className} />
	return (
		<img
			src={source}
			alt=""
			loading="lazy"
			referrerPolicy="no-referrer"
			className={cn('shrink-0 rounded-full bg-muted object-cover', className)}
			onError={() => setFailed(failed + 1)}
		/>
	)
}

export const InstrumentIcon = ({
	instrument,
	className = 'size-5',
}: {
	instrument: IconSubject
	className?: string
}) => {
	const spec = iconFor(instrument)
	if (spec.kind === 'none') return <Fallback label={spec.label} className={className} />
	if (spec.kind === 'single') {
		return <Picture sources={spec.sources} label={spec.label} className={className} />
	}
	return (
		<span className={cn('relative inline-flex shrink-0', className)}>
			<Picture sources={spec.base} label={spec.label} className="size-full" />
			<Picture
				sources={spec.quote}
				label={spec.label}
				className="absolute -right-1 -bottom-1 size-1/2 ring-1 ring-background"
			/>
		</span>
	)
}
