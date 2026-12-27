import type { ReactNode } from 'react'

export const TableFrame = ({ label, children }: { label: string; children: ReactNode }) => (
	<div
		role="group"
		aria-label={label}
		tabIndex={0}
		className="overflow-x-auto rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring"
	>
		{children}
	</div>
)
