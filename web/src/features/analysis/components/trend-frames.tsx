import { cn } from '$/cn'

import { analysisCopy as copy } from '../copy'
import { leanOf } from '../engine/reading'
import { frameName } from '../engine/words'
import { useAnalysis } from '../hooks/use-analysis'
import { LEAN_ICONS, LEAN_TONES } from './lean-style'

type Props = {
	instrumentId: string | undefined
	active: string
	labelOf: (resolution: string) => string
	onPick: (resolution: string) => void
}

export const TrendFrames = ({ instrumentId, active, labelOf, onPick }: Props) => {
	const { data } = useAnalysis(instrumentId)
	if (!data || data.frames.length === 0) return null
	return (
		<fieldset className="m-0 flex items-center gap-0.5 border-0 p-0">
			<legend className="sr-only">{copy.frames}</legend>
			<span aria-hidden className="pr-1 text-muted-foreground">
				{copy.trendStrip}
			</span>
			{data.frames.map((frame) => {
				const lean = leanOf(frame.score)
				const Icon = LEAN_ICONS[lean]
				const label = copy.trendFrame(frameName(frame.resolution), copy.leans[lean])
				return (
					<button
						key={frame.resolution}
						type="button"
						aria-label={label}
						aria-pressed={frame.resolution === active}
						title={label}
						onClick={() => onPick(frame.resolution)}
						className={cn(
							'flex h-5 cursor-pointer items-center gap-0.5 rounded-sm px-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
							frame.resolution === active && 'bg-muted',
						)}
					>
						{labelOf(frame.resolution)}
						<Icon aria-hidden className={cn('size-3.5', LEAN_TONES[lean])} />
					</button>
				)
			})}
		</fieldset>
	)
}
