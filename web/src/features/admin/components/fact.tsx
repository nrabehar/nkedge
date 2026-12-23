import type { ReactNode } from 'react'

export const Fact = ({ term, children }: { term: string; children: ReactNode }) => (
	<div className="flex min-w-0 flex-col gap-1 border-t pt-2">
		<dt className="text-xs text-muted-foreground">{term}</dt>
		<dd className="text-sm tabular-nums">{children}</dd>
	</div>
)
