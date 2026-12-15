import {
	IconCopy,
	IconEye,
	IconEyeOff,
	IconLock,
	IconLockOpen,
	IconSettings,
	IconTrash,
} from '@tabler/icons-react'
import type { Value } from '@nkedge/script'

import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { cssToRgba, rgbaToHex } from '../engine/colors'
import type { DrawingReport } from '../hooks/use-drawings'
import { useWorkbenchCopy } from '../locales'

type DrawingSelectionBarProps = {
	report: DrawingReport
	onParam: (name: string, value: Value) => void
	onSettings: () => void
	onLock: () => void
	onVisibility: () => void
	onClone: () => void
	onRemove: () => void
}

const Action = ({
	label,
	onClick,
	children,
}: {
	label: string
	onClick: () => void
	children: React.ReactNode
}) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button variant="ghost" size="icon-sm" aria-label={label} onClick={onClick}>
				{children}
			</Button>
		</TooltipTrigger>
		<TooltipContent>{label}</TooltipContent>
	</Tooltip>
)

export const DrawingSelectionBar = ({
	report,
	onParam,
	onSettings,
	onLock,
	onVisibility,
	onClone,
	onRemove,
}: DrawingSelectionBarProps) => {
	const { drawings: copy } = useWorkbenchCopy()
	const labels = copy.selected
	const colors = (report.analysis?.params ?? [])
		.filter((param) => param.kind === 'color')
		.slice(0, 3)
	const { locked, visible } = report.drawing
	return (
		<div
			role="toolbar"
			aria-label={report.name}
			className="absolute top-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border bg-popover px-1.5 py-1 text-popover-foreground shadow-md"
		>
			<span className="max-w-40 truncate px-1.5 text-xs font-medium">{report.name}</span>
			{colors.map((param) => {
				const value = report.values[param.name]
				return (
					<input
						key={param.name}
						type="color"
						aria-label={`${labels.color}: ${param.label}`}
						title={param.label}
						value={rgbaToHex(typeof value === 'number' ? value : 0)}
						onChange={(event) => onParam(param.name, cssToRgba(event.target.value))}
						className="size-6 cursor-pointer rounded border-0 bg-transparent p-0.5"
					/>
				)
			})}
			<span aria-hidden className="mx-1 h-5 w-px bg-border" />
			<Action label={labels.settings} onClick={onSettings}>
				<IconSettings />
			</Action>
			<Action label={locked ? labels.unlock : labels.lock} onClick={onLock}>
				{locked ? <IconLock /> : <IconLockOpen />}
			</Action>
			<Action label={visible ? labels.hide : labels.show} onClick={onVisibility}>
				{visible ? <IconEye /> : <IconEyeOff />}
			</Action>
			<Action label={labels.clone} onClick={onClone}>
				<IconCopy />
			</Action>
			<Action label={labels.remove} onClick={onRemove}>
				<IconTrash />
			</Action>
		</div>
	)
}
