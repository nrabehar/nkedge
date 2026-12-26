import { NkClose } from '@/shared/icons'
import { Button } from '@ui/button'

import { workbenchCopy } from '../../copy'
import type { CompareLine } from '../../engine/compare'

type Props = {
	compare: readonly CompareLine[]
	bottom: number
	onRemove: (id: string) => void
}

export const CompareChips = ({ compare, bottom, onRemove }: Props) => {
	if (compare.length === 0) return null
	return (
		<div className="absolute left-2 z-10 flex flex-wrap gap-1" style={{ bottom: bottom + 10 }}>
			{compare.map((line) => (
				<span
					key={line.id}
					className="flex h-7 items-center gap-1.5 rounded-md border bg-popover pr-0.5 pl-2 text-xs font-medium"
				>
					<span
						aria-hidden
						className="size-2 rounded-full"
						style={{ backgroundColor: line.color }}
					/>
					{line.symbol}
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={workbenchCopy.toolbar.removeCompare(line.symbol)}
						onClick={() => onRemove(line.id)}
					>
						<NkClose />
					</Button>
				</span>
			))}
		</div>
	)
}
