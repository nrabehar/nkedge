import {
	IconCloudCheck,
	IconCloudExclamation,
	IconCloudOff,
	IconCloudUp,
} from '@tabler/icons-react'

import { cn } from '$/cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { workspaceCopy as copy } from './copy'
import { saveText } from './save-text'
import { useWorkspaceStatus, workspace } from './workspace'
import type { SyncState } from './workspace-sync'

const ICONS: Record<SyncState, typeof IconCloudCheck> = {
	saved: IconCloudCheck,
	saving: IconCloudUp,
	offline: IconCloudOff,
	refused: IconCloudExclamation,
	paused: IconCloudOff,
}

const SHORT: Partial<Record<SyncState, string>> = {
	offline: copy.offlineShort,
	refused: copy.refusedShort,
}

export const SaveState = ({
	quiet = false,
	className,
}: {
	quiet?: boolean
	className?: string
}) => {
	const status = useWorkspaceStatus()
	const text = saveText(status)
	const alarm = status.state === 'refused' || status.state === 'offline'
	if (quiet && !alarm) return null
	const Icon = ICONS[status.state]

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={text}
					onClick={() => void workspace.retry()}
					className={cn(
						'flex h-8 items-center gap-1.5 rounded-md px-1.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4',
						alarm && 'text-warning',
						className,
					)}
				>
					<Icon aria-hidden="true" />
					{SHORT[status.state] && (
						<span className="max-sm:sr-only">{SHORT[status.state]}</span>
					)}
				</button>
			</TooltipTrigger>
			<TooltipContent>
				{text}
				{alarm && ` ${copy.retry}.`}
			</TooltipContent>
		</Tooltip>
	)
}
