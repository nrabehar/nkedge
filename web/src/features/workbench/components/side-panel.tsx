import { IconX } from '@tabler/icons-react'
import type { ReactNode } from 'react'

import { Button } from '@ui/button'

import { workbenchCopy } from '../copy'

type SidePanelProps = {
	title: string
	actions?: ReactNode
	onClose: () => void
	children: ReactNode
}

export const SidePanel = ({ title, actions, onClose, children }: SidePanelProps) => (
	<aside aria-label={title} className="flex h-full w-72 shrink-0 flex-col border-l">
		<header className="flex items-center gap-1 border-b py-1.5 pr-2 pl-3">
			<h2 className="mr-auto min-w-0 truncate text-sm font-semibold">{title}</h2>
			{actions}
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label={workbenchCopy.closePanel(title)}
				onClick={onClose}
			>
				<IconX />
			</Button>
		</header>
		{children}
	</aside>
)

export const PanelEmpty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
	<div className="flex flex-col items-start gap-3 p-4">
		<p className="text-sm text-pretty text-muted-foreground">{children}</p>
		{action}
	</div>
)
