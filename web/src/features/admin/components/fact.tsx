import type { ReactNode } from 'react'

export const Fact = ({ term, children }: { term: string; children: ReactNode }) => (
	<div className="flex min-w-0 flex-col gap-1 border-t pt-2">
		<dt className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
			{term}
		</dt>
		<dd className="font-mono text-sm tabular-nums">{children}</dd>
	</div>
)
