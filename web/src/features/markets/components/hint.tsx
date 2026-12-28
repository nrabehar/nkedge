import type { ReactElement, ReactNode } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

export const Hint = ({ text, children }: { text: ReactNode; children: ReactElement }) => (
	<Tooltip delayDuration={150}>
		<TooltipTrigger asChild>{children}</TooltipTrigger>
		<TooltipContent>{text}</TooltipContent>
	</Tooltip>
)
