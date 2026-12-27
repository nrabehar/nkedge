import {
	IconEye,
	IconEyeOff,
	IconLock,
	IconLockOpen,
	IconPlus,
	IconTrash,
} from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import { workbenchCopy } from '../copy'
import { PanelEmpty, SidePanel } from './side-panel'

export type TreeItem = {
	id: string
	name: string
	visible: boolean
	locked?: boolean
}

type ObjectTreePanelProps = {
	indicators: readonly TreeItem[]
	drawings: readonly TreeItem[]
	selected: string | undefined
	onSelect: (id: string) => void
	onIndicatorVisible: (id: string) => void
	onIndicatorLock: (id: string) => void
	onIndicatorRemove: (id: string) => void
	onDrawingVisible: (id: string) => void
	onDrawingLock: (id: string) => void
	onDrawingRemove: (id: string) => void
	onAdd: () => void
	onClose: () => void
}

const Entry = ({
	item,
	selected,
	onSelect,
	onVisible,
	onLock,
	onRemove,
}: {
	item: TreeItem
	selected: boolean
	onSelect: () => void
	onVisible: () => void
	onLock?: () => void
	onRemove: () => void
}) => {
	const copy = workbenchCopy.objectTree
	return (
		<li className={cn('group flex items-center', selected && 'bg-muted')}>
			<button
				type="button"
				onClick={onSelect}
				className={cn(
					'min-w-0 flex-1 cursor-pointer truncate px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted',
					!item.visible && 'opacity-50',
				)}
			>
				{item.name}
			</button>
			<span className="flex pr-1">
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={`${item.visible ? copy.hide : copy.show} ${item.name}`}
					onClick={onVisible}
				>
					{item.visible ? <IconEye /> : <IconEyeOff />}
				</Button>
				{onLock && (
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={`${item.locked ? copy.unlock : copy.lock} ${item.name}`}
						onClick={onLock}
					>
						{item.locked ? <IconLock /> : <IconLockOpen />}
					</Button>
				)}
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={`${copy.remove} ${item.name}`}
					disabled={item.locked === true}
					onClick={onRemove}
				>
					<IconTrash />
				</Button>
			</span>
		</li>
	)
}

export const ObjectTreePanel = ({
	indicators,
	drawings,
	selected,
	onSelect,
	onIndicatorVisible,
	onIndicatorLock,
	onIndicatorRemove,
	onDrawingVisible,
	onDrawingLock,
	onDrawingRemove,
	onAdd,
	onClose,
}: ObjectTreePanelProps) => {
	const copy = workbenchCopy.objectTree
	const empty = indicators.length === 0 && drawings.length === 0
	return (
		<SidePanel title={copy.title} onClose={onClose}>
			{empty ? (
				<PanelEmpty
					action={
						<Button size="sm" onClick={onAdd}>
							<IconPlus aria-hidden="true" />
							{copy.add}
						</Button>
					}
				>
					{copy.empty}
				</PanelEmpty>
			) : (
				<div className="min-h-0 flex-1 overflow-y-auto">
					{indicators.length > 0 && (
						<section>
							<h3 className="px-3 pt-3 pb-1 text-[11px] font-semibold text-muted-foreground">
								{copy.indicators}
							</h3>
							<ul>
								{indicators.map((item) => (
									<Entry
										key={item.id}
										item={item}
										selected={false}
										onSelect={() => onSelect(item.id)}
										onVisible={() => onIndicatorVisible(item.id)}
										onLock={() => onIndicatorLock(item.id)}
										onRemove={() => onIndicatorRemove(item.id)}
									/>
								))}
							</ul>
						</section>
					)}
					{drawings.length > 0 && (
						<section>
							<h3 className="px-3 pt-3 pb-1 text-[11px] font-semibold text-muted-foreground">
								{copy.drawings}
							</h3>
							<ul>
								{drawings.map((item) => (
									<Entry
										key={item.id}
										item={item}
										selected={item.id === selected}
										onSelect={() => onSelect(item.id)}
										onVisible={() => onDrawingVisible(item.id)}
										onLock={() => onDrawingLock(item.id)}
										onRemove={() => onDrawingRemove(item.id)}
									/>
								))}
							</ul>
						</section>
					)}
				</div>
			)}
		</SidePanel>
	)
}
