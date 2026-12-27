import { NkCalendarSearch } from '@/shared/icons'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { ScaleMode } from '../chart/layer-types'
import type { RangeId } from '../engine/ranges'
import type { TimeFormat } from '../engine/time-format'
import { useClock } from '../hooks/use-clock'
import type { FeedState } from '../hooks/use-live-bars'
import { workbenchCopy } from '../copy'
import type { Visibility } from '../state/chart-settings'
import type { ScaleOptions } from '../state/workbench-state'

import { GotoDateDialog } from './goto-date-dialog'
import { PriceScaleMenu } from './price-scale-menu'
import { visibilityClass } from './visibility'

const FEED_LED: Readonly<Record<FeedState, string>> = {
	idle: 'bg-muted-foreground',
	connecting: 'bg-warning text-warning',
	live: 'bg-up text-up',
	reconnecting: 'bg-warning text-warning',
}

type RangeBarProps = {
	onRange: (id: RangeId) => void
	onGoto: (seconds: number) => void
	scale: ScaleMode
	scaleOptions: ScaleOptions
	onScale: (scale: ScaleMode) => void
	onScaleOptions: (options: ScaleOptions) => void
	format: TimeFormat
	scaleButtons: Visibility
	ranges: readonly RangeId[]
	feed: FeedState | undefined
	trend: ReactNode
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
	ranges,
	feed,
	trend,
}: RangeBarProps) => {
	const copy = workbenchCopy.rangeBar
	const clock = useClock(format)
	const [going, setGoing] = useState(false)
	return (
		<div className="no-scrollbar flex h-8 shrink-0 items-center gap-0.5 border-t bg-chrome px-2 text-xs max-md:overflow-x-auto max-md:overflow-y-hidden max-md:*:shrink-0">
			<fieldset className="m-0 flex items-center gap-0.5 rounded-md border-0 bg-muted/50 p-0.5">
				<legend className="sr-only">{copy.title}</legend>
				{ranges.map((id) => (
					<Button
						key={id}
						variant="ghost"
						size="xs"
						aria-label={copy.ranges[id]}
						className="h-5 px-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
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
				<NkCalendarSearch />
			</Button>
			<GotoDateDialog open={going} onOpenChange={setGoing} onGo={onGoto} />
			{trend && (
				<>
					<span aria-hidden className="mx-1 h-4 w-px bg-border" />
					{trend}
				</>
			)}
			{feed && (
				<output
					aria-live="polite"
					aria-label={copy.feedLabel(copy.feed[feed])}
					className="ml-auto flex items-center gap-1.5 pr-2 text-muted-foreground"
				>
					<span aria-hidden className={cn('size-1.5 rounded-full', FEED_LED[feed])} />
					{copy.feed[feed]}
				</output>
			)}
			<span
				className={cn('font-data text-muted-foreground tabular-nums', !feed && 'ml-auto')}
			>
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
