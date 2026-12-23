import {
	NkCamera,
	NkChevronLeft,
	NkChevronRight,
	NkResetView,
	NkScrollToEnd,
	NkZoomIn,
	NkZoomOut,
} from '@/shared/icons'
import type { NkIcon } from '@/shared/icons'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import type { Gutter } from '../chart/layer-types'
import { workbenchCopy } from '../copy'
import type { Visibility } from '../state/chart-settings'

const GAP = 10

type NavigationProps = {
	gutter: Gutter
	visibility: Visibility
	onZoom: (direction: 1 | -1) => void
	onScroll: (direction: 1 | -1) => void
	onReset: () => void
	onScreenshot: () => void
}

const REVEAL: Readonly<Record<Visibility, string>> = {
	always: '',
	hover: 'translate-y-1 opacity-0 group-hover/chart:translate-y-0 group-hover/chart:opacity-100 focus-within:translate-y-0 focus-within:opacity-100',
	never: 'hidden',
}

const PillButton = ({
	icon: Icon,
	label,
	onClick,
}: {
	icon: NkIcon
	label: string
	onClick: () => void
}) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={label}
				onClick={onClick}
				className="rounded-[3px] text-muted-foreground hover:text-foreground"
			>
				<Icon />
			</Button>
		</TooltipTrigger>
		<TooltipContent side="top" sideOffset={6}>
			{label}
		</TooltipContent>
	</Tooltip>
)

export const ChartNavigation = ({
	gutter,
	visibility,
	onZoom,
	onScroll,
	onReset,
	onScreenshot,
}: NavigationProps) => {
	const copy = workbenchCopy.navigation
	return (
		<div
			role="toolbar"
			aria-label={copy.title}
			className={cn(
				'absolute z-10 flex -translate-x-1/2 items-center gap-px rounded-md border bg-popover p-0.5 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.7)] transition-[opacity,translate] duration-200 ease-(--ease-out-strong) motion-reduce:transition-opacity',
				REVEAL[visibility],
			)}
			style={{
				left: `calc(50% - ${String(gutter.right / 2)}px)`,
				bottom: gutter.bottom + GAP,
			}}
		>
			<PillButton icon={NkZoomOut} label={copy.zoomOut} onClick={() => onZoom(-1)} />
			<PillButton icon={NkZoomIn} label={copy.zoomIn} onClick={() => onZoom(1)} />
			<span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
			<PillButton icon={NkChevronLeft} label={copy.back} onClick={() => onScroll(-1)} />
			<PillButton icon={NkChevronRight} label={copy.forward} onClick={() => onScroll(1)} />
			<span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
			<PillButton icon={NkResetView} label={copy.reset} onClick={onReset} />
			<PillButton icon={NkCamera} label={copy.screenshot} onClick={onScreenshot} />
		</div>
	)
}

type LatestProps = { gutter: Gutter; shown: boolean; onClick: () => void }

export const LatestButton = ({ gutter, shown, onClick }: LatestProps) => {
	const label = workbenchCopy.navigation.latest
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					variant="outline"
					size="icon-sm"
					aria-label={label}
					aria-hidden={!shown}
					tabIndex={shown ? 0 : -1}
					onClick={onClick}
					className={cn(
						'absolute z-10 rounded-md bg-popover shadow-[0_10px_30px_-18px_rgb(0_0_0/0.7)] transition-[opacity,scale,background-color] duration-200 ease-(--ease-out-strong) dark:bg-popover',
						shown ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0',
					)}
					style={{ right: gutter.right + GAP, bottom: gutter.bottom + GAP }}
				>
					<NkScrollToEnd />
				</Button>
			</TooltipTrigger>
			<TooltipContent side="left" sideOffset={6}>
				{label}
			</TooltipContent>
		</Tooltip>
	)
}
