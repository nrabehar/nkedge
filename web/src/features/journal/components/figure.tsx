import type { ReactNode } from 'react'

import { cn } from '$/cn'

type FigureProps = {
	label: string
	value: ReactNode
	detail?: ReactNode
	tone?: string | undefined
}

export const Figure = ({ label, value, detail, tone }: FigureProps) => (
	<div className="flex min-w-0 flex-col gap-1">
		<dt className="text-sm text-muted-foreground">{label}</dt>
		<dd className="flex flex-col gap-0.5">
			<span className={cn('text-2xl font-medium tracking-tight break-words', tone)}>
				{value}
			</span>
			{detail && (
				<span className="text-xs leading-relaxed text-pretty text-muted-foreground">
					{detail}
				</span>
			)}
		</dd>
	</div>
)
