import {
	IconAlertTriangleFilled,
	IconCircleCheckFilled,
	IconCircleXFilled,
	IconLoader2,
	IconPlayerPauseFilled,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

import { cn } from '$/cn'

export type StatusLevel = 'fine' | 'success' | 'busy' | 'off' | 'warning' | 'critical'

const TONE: Record<StatusLevel, string> = {
	fine: 'text-muted-foreground',
	success: 'text-up',
	busy: 'text-info',
	off: 'text-muted-foreground',
	warning: 'text-warning',
	critical: 'text-destructive',
}

export const StatusMark = ({ level, className }: { level: StatusLevel; className?: string }) => {
	const shared = cn('size-3.5 shrink-0', TONE[level], className)
	if (level === 'warning')
		return <IconAlertTriangleFilled aria-hidden="true" className={shared} />
	if (level === 'success') return <IconCircleCheckFilled aria-hidden="true" className={shared} />
	if (level === 'critical') return <IconCircleXFilled aria-hidden="true" className={shared} />
	if (level === 'off') return <IconPlayerPauseFilled aria-hidden="true" className={shared} />
	if (level === 'busy')
		return (
			<IconLoader2
				aria-hidden="true"
				className={cn(shared, 'animate-spin motion-reduce:animate-none')}
			/>
		)
	return null
}

export const Status = ({
	level,
	children,
	className,
}: {
	level: StatusLevel
	children: ReactNode
	className?: string
}) => (
	<span className={cn('inline-flex min-w-0 items-center gap-1.5', TONE[level], className)}>
		<StatusMark level={level} />
		<span className="min-w-0">{children}</span>
	</span>
)
