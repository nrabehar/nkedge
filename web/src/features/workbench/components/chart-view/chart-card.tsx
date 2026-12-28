import { IconX } from '@tabler/icons-react'
import type { ReactNode } from 'react'

import { Button } from '@ui/button'

import { workbenchCopy } from '../../copy'

type Props = {
	title: string
	detail?: string | undefined
	style: React.CSSProperties
	onClose: () => void
	children: ReactNode
}

export const CARD_WIDTH = 304

export const ChartCard = ({ title, detail, style, onClose, children }: Props) => (
	<section
		aria-label={title}
		className="absolute z-30 flex max-h-[70%] max-w-[calc(100%-1rem)] flex-col overflow-hidden rounded-lg border bg-popover text-sm text-popover-foreground shadow-[0_16px_40px_-20px_rgb(0_0_0/0.7)]"
		style={{ width: CARD_WIDTH, ...style }}
	>
		<header className="flex items-start gap-2 border-b py-2 pr-1.5 pl-3">
			<div className="mr-auto min-w-0">
				<h3 className="font-semibold text-balance">{title}</h3>
				{detail && <p className="font-data text-xs text-muted-foreground">{detail}</p>}
			</div>
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label={workbenchCopy.closePanel(title)}
				onClick={onClose}
			>
				<IconX />
			</Button>
		</header>
		<div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
	</section>
)
