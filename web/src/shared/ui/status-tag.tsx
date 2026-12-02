import { cn } from '$/cn'

type StatusTone = 'up' | 'down' | 'muted'

type StatusTagProps = {
	tone: StatusTone
	children: React.ReactNode
}

const TONE_CLASS: Record<StatusTone, string> = {
	up: 'text-up',
	down: 'text-down',
	muted: 'text-muted-foreground',
}

export const StatusTag = ({ tone, children }: StatusTagProps) => (
	<span className={cn('font-mono text-[11px] tracking-wider uppercase', TONE_CLASS[tone])}>
		{children}
	</span>
)
