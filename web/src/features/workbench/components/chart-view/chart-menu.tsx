import {
	IconArrowDownRight,
	IconArrowUpRight,
	IconClipboard,
	IconCopyPlus,
	IconInfoCircle,
	IconMinus,
	IconNotebook,
	IconTargetArrow,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

import {
	NkAlert,
	NkCopy,
	NkEyeOff,
	NkLock,
	NkLockOpen,
	NkPlay,
	NkResetView,
	NkSettings,
	NkTrash,
} from '@/shared/icons'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

import type { ChartSpot } from '../../chart/layer-types'
import { workbenchCopy } from '../../copy'
import { formatPrice } from '../../engine/format'
import type { Side } from '../../state/paper-schema'
import { useDrawingClip } from '../../state/drawing-clip'

import type { ChartTools } from './chart-tools'

export type MenuPoint = { spot: ChartSpot; onBar: boolean }

type Props = {
	point: MenuPoint | undefined
	tools: ChartTools
	digits: number
	timeText: string
	onClose: () => void
	onAlert: ((price: number) => void) | undefined
	onStory: (spot: ChartSpot) => void
	onPaste: (spot: ChartSpot) => void
	onRemoveDrawing: (id: string) => void
	onReset: () => void
}

const Item = ({
	icon,
	label,
	onSelect,
	destructive = false,
}: {
	icon: ReactNode
	label: string
	onSelect: () => void
	destructive?: boolean
}) => (
	<DropdownMenuItem
		variant={destructive ? 'destructive' : 'default'}
		onSelect={onSelect}
		className="gap-2.5 px-2 py-1.5"
	>
		{icon}
		{label}
	</DropdownMenuItem>
)

const orderKind = (side: Side, price: number, last: number): 'limit' | 'stop' =>
	(side === 'buy') === price < last ? 'limit' : 'stop'

const DrawingItems = ({
	id,
	tools,
	onRemove,
}: {
	id: string
	tools: ChartTools
	onRemove: (id: string) => void
}) => {
	const copy = workbenchCopy.chartMenu.drawing
	const locked = tools.drawing(id)?.locked ?? false
	const note = tools.drawingJournal(id)
	const practise = tools.drawingPractice(id)
	return (
		<>
			<Item
				icon={<NkSettings />}
				label={copy.settings}
				onSelect={() => tools.onDrawingSettings(id)}
			/>
			{tools.onDrawingAlert && (
				<Item
					icon={<NkAlert />}
					label={copy.alert}
					onSelect={() => tools.onDrawingAlert?.(id)}
				/>
			)}
			{practise && (
				<Item icon={<IconTargetArrow />} label={copy.practise} onSelect={practise} />
			)}
			{note && <Item icon={<IconNotebook />} label={copy.journal} onSelect={note} />}
			<Item icon={<NkCopy />} label={copy.copy} onSelect={() => tools.onDrawingCopy(id)} />
			<Item
				icon={<IconCopyPlus />}
				label={copy.duplicate}
				onSelect={() => tools.onDrawingDuplicate(id)}
			/>
			<Item
				icon={locked ? <NkLockOpen /> : <NkLock />}
				label={locked ? copy.unlock : copy.lock}
				onSelect={() => tools.onDrawingLock(id)}
			/>
			<Item icon={<NkEyeOff />} label={copy.hide} onSelect={() => tools.onDrawingHide(id)} />
			<DropdownMenuSeparator />
			<Item
				icon={<NkTrash />}
				label={copy.remove}
				onSelect={() => onRemove(id)}
				destructive
			/>
		</>
	)
}

const SpotItems = ({
	point,
	tools,
	digits,
	onAlert,
	onStory,
	onPaste,
	onReset,
}: Omit<Props, 'point' | 'onClose' | 'timeText' | 'onRemoveDrawing'> & { point: MenuPoint }) => {
	const copy = workbenchCopy.chartMenu
	const { spot, onBar } = point
	const clip = useDrawingClip()
	const price = formatPrice(spot.price, digits)
	const { last } = tools
	const level = Number(spot.price.toFixed(digits))
	return (
		<>
			{onBar && (
				<>
					<Item
						icon={<IconInfoCircle />}
						label={copy.story}
						onSelect={() => onStory(spot)}
					/>
					<DropdownMenuSeparator />
				</>
			)}
			{onAlert && !tools.replaying && (
				<Item
					icon={<NkAlert />}
					label={copy.alert(price)}
					onSelect={() => onAlert(level)}
				/>
			)}
			<Item
				icon={<IconMinus />}
				label={copy.line(price)}
				onSelect={() => tools.onLine(spot.time, level)}
			/>
			<Item
				icon={<NkCopy />}
				label={copy.copyPrice}
				onSelect={() => void navigator.clipboard?.writeText(level.toFixed(digits))}
			/>
			{clip && (
				<Item icon={<IconClipboard />} label={copy.paste} onSelect={() => onPaste(spot)} />
			)}
			{tools.tradable && last !== undefined && (
				<>
					<DropdownMenuSeparator />
					<Item
						icon={<IconArrowUpRight />}
						label={copy.buy(price)}
						onSelect={() => tools.onOrder('buy', orderKind('buy', level, last), level)}
					/>
					<Item
						icon={<IconArrowDownRight />}
						label={copy.sell(price)}
						onSelect={() =>
							tools.onOrder('sell', orderKind('sell', level, last), level)
						}
					/>
				</>
			)}
			{tools.onJournal && (
				<Item
					icon={<IconNotebook />}
					label={copy.journal(price)}
					onSelect={() => tools.onJournal?.(level)}
				/>
			)}
			<DropdownMenuSeparator />
			{onBar && !tools.replaying && (
				<Item
					icon={<NkPlay />}
					label={copy.replay}
					onSelect={() => tools.onReplay(spot.time)}
				/>
			)}
			<Item icon={<NkResetView />} label={copy.reset} onSelect={onReset} />
			<Item icon={<NkSettings />} label={copy.settings} onSelect={tools.onSettings} />
		</>
	)
}

export const ChartMenu = ({ point, onClose, onRemoveDrawing, timeText, ...rest }: Props) => {
	if (!point) return null
	const { spot } = point
	const { tools, digits } = rest
	const drawing = spot.drawing === undefined ? undefined : tools.drawing(spot.drawing)
	return (
		<DropdownMenu
			key={`${String(spot.x)}:${String(spot.y)}`}
			open
			modal={false}
			onOpenChange={(open) => !open && onClose()}
		>
			<DropdownMenuTrigger
				aria-hidden
				tabIndex={-1}
				className="pointer-events-none absolute size-0"
				style={{ left: spot.x, top: spot.y }}
			/>
			<DropdownMenuContent
				side="right"
				sideOffset={2}
				collisionPadding={8}
				aria-label={workbenchCopy.chartMenu.title}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onContextMenu={(event) => event.preventDefault()}
				className="w-auto min-w-60"
			>
				<DropdownMenuLabel className="flex items-baseline justify-between gap-6 px-2 text-xs font-normal text-muted-foreground">
					{drawing ? (
						drawing.name
					) : (
						<>
							<span className="font-data text-foreground tabular-nums">
								{formatPrice(spot.price, digits)}
							</span>
							<span>{timeText}</span>
						</>
					)}
				</DropdownMenuLabel>
				{drawing && spot.drawing !== undefined ? (
					<DrawingItems id={spot.drawing} tools={tools} onRemove={onRemoveDrawing} />
				) : (
					<SpotItems point={point} {...rest} />
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
