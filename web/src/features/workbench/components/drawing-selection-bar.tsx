import { IconNotebook, IconTargetArrow } from '@tabler/icons-react'

import {
	NkAlert,
	NkCopy,
	NkGrip,
	NkEye,
	NkEyeOff,
	NkLock,
	NkLockOpen,
	NkSettings,
	NkTrash,
} from '@/shared/icons'
import type { Value } from '@nkedge/script'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import type { DrawingReport } from '../hooks/use-drawings'
import { workbenchCopy } from '../copy'

import { RgbaInput } from './rgba-input'
import { useDraggable } from './use-draggable'

type DrawingSelectionBarProps = {
	report: DrawingReport
	onParam: (name: string, value: Value) => void
	onSettings: () => void
	onLock: () => void
	onVisibility: () => void
	onAlert: (() => void) | undefined
	onPractise: (() => void) | undefined
	onJournal: (() => void) | undefined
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
	onAlert,
	onPractise,
	onJournal,
	onClone,
	onRemove,
}: DrawingSelectionBarProps) => {
	const copy = workbenchCopy.drawings
	const drag = useDraggable('selection')
	const labels = copy.selected
	const colors = (report.analysis?.params ?? [])
		.filter((param) => param.kind === 'color')
		.slice(0, 3)
	const { locked, visible } = report.drawing
	return (
		<div
			ref={drag.ref}
			style={drag.style}
			role="toolbar"
			aria-label={report.name}
			className="absolute top-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border bg-popover px-1.5 py-1 text-popover-foreground shadow-md"
		>
			<div
				{...drag.grip}
				aria-hidden
				className={cn(
					'flex h-7 w-4 touch-none items-center justify-center text-muted-foreground hover:text-foreground',
					drag.dragging ? 'cursor-grabbing' : 'cursor-grab',
				)}
			>
				<NkGrip className="size-4" />
			</div>
			<span className="max-w-40 truncate px-1.5 text-xs font-medium">{report.name}</span>
			{colors.map((param) => {
				const value = report.values[param.name]
				return (
					<RgbaInput
						key={param.name}
						compact
						label={`${labels.color}: ${param.label}`}
						value={typeof value === 'number' ? value : 0}
						onChange={(next) => onParam(param.name, next)}
					/>
				)
			})}
			<span aria-hidden className="mx-1 h-5 w-px bg-border" />
			<Action label={labels.settings} onClick={onSettings}>
				<NkSettings />
			</Action>
			{onAlert && (
				<Action label={labels.alert} onClick={onAlert}>
					<NkAlert />
				</Action>
			)}
			{onPractise && (
				<Action label={labels.practise} onClick={onPractise}>
					<IconTargetArrow />
				</Action>
			)}
			{onJournal && (
				<Action label={labels.journal} onClick={onJournal}>
					<IconNotebook />
				</Action>
			)}
			<Action label={locked ? labels.unlock : labels.lock} onClick={onLock}>
				{locked ? <NkLock /> : <NkLockOpen />}
			</Action>
			<Action label={visible ? labels.hide : labels.show} onClick={onVisibility}>
				{visible ? <NkEye /> : <NkEyeOff />}
			</Action>
			<Action label={labels.clone} onClick={onClone}>
				<NkCopy />
			</Action>
			<Action label={labels.remove} onClick={onRemove}>
				<NkTrash />
			</Action>
		</div>
	)
}
