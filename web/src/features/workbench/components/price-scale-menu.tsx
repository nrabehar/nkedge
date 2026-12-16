import { IconSettings } from '@tabler/icons-react'

import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

import { useWorkbenchCopy } from '../locales'
import { SCALE_MODES } from '../state/workbench-state'
import type { ScaleOptions } from '../state/workbench-state'

import type { ScaleMode } from '../chart/workbench-layer'

type PriceScaleMenuProps = {
	scale: ScaleMode
	options: ScaleOptions
	onScale: (scale: ScaleMode) => void
	onOptions: (options: ScaleOptions) => void
}

const isScale = (value: string): value is ScaleMode => SCALE_MODES.some((mode) => mode === value)

export const PriceScaleMenu = ({ scale, options, onScale, onOptions }: PriceScaleMenuProps) => {
	const { toolbar, scales, priceScale: copy } = useWorkbenchCopy()
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon-xs" aria-label={toolbar.scale}>
					<IconSettings />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side="top" className="w-56">
				<DropdownMenuItem onSelect={() => onOptions({ ...options, auto: true })}>
					{copy.reset}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuCheckboxItem
					checked={options.auto}
					onCheckedChange={(auto) => onOptions({ ...options, auto })}
				>
					{copy.auto}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem
					checked={options.invert}
					onCheckedChange={(invert) => onOptions({ ...options, invert })}
				>
					{copy.invert}
				</DropdownMenuCheckboxItem>
				<DropdownMenuSeparator />
				<DropdownMenuRadioGroup
					value={scale}
					onValueChange={(value) => isScale(value) && onScale(value)}
				>
					{SCALE_MODES.map((mode) => (
						<DropdownMenuRadioItem key={mode} value={mode}>
							{scales[mode]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
