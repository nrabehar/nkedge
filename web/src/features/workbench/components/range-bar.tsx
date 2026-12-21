import { IconCalendarSearch } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { ScaleMode } from '../chart/layer-types'
import { RANGE_IDS } from '../engine/ranges'
import type { RangeId } from '../engine/ranges'
import type { TimeFormat } from '../engine/time-format'
import { useClock } from '../hooks/use-clock'
import { useWorkbenchCopy } from '../locales'
import type { Visibility } from '../state/chart-settings'
import type { ScaleOptions } from '../state/workbench-state'

import { GotoDateDialog } from './goto-date-dialog'
import { PriceScaleMenu } from './price-scale-menu'
import { visibilityClass } from './visibility'

type RangeBarProps = {
	onRange: (id: RangeId) => void
	onGoto: (seconds: number) => void
	scale: ScaleMode
	scaleOptions: ScaleOptions
	onScale: (scale: ScaleMode) => void
	onScaleOptions: (options: ScaleOptions) => void
	format: TimeFormat
	scaleButtons: Visibility
}

export const RangeBar = ({
	onRange,
	onGoto,
	scale,
	scaleOptions,
	onScale,
	onScaleOptions,
	format,
	scaleButtons,
}: RangeBarProps) => {
	const { rangeBar: copy } = useWorkbenchCopy()
	const clock = useClock(format)
	const [going, setGoing] = useState(false)
	return (
		<div className="flex h-8 shrink-0 items-center gap-0.5 border-t bg-background px-2 text-xs">
			<fieldset className="m-0 flex items-center border-0 p-0">
				<legend className="sr-only">{copy.title}</legend>
				{RANGE_IDS.map((id) => (
					<Button
						key={id}
						variant="ghost"
						size="xs"
						aria-label={copy.ranges[id]}
						onClick={() => onRange(id)}
					>
						{id}
					</Button>
				))}
			</fieldset>
			<span aria-hidden className="mx-1 h-4 w-px bg-border" />
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label={copy.gotoTitle}
				onClick={() => setGoing(true)}
			>
				<IconCalendarSearch />
			</Button>
			<GotoDateDialog open={going} onOpenChange={setGoing} onGo={onGoto} />
			<span className="ml-auto font-mono text-muted-foreground tabular-nums">
				{clock.time} {clock.zone}
			</span>
			<span className={cn('flex', visibilityClass(scaleButtons))}>
				<PriceScaleMenu
					scale={scale}
					options={scaleOptions}
					onScale={onScale}
					onOptions={onScaleOptions}
				/>
			</span>
		</div>
	)
}
