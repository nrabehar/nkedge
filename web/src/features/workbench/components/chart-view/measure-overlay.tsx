import { cn } from '$/cn'

import type { MeasureBox } from '../../chart/measure-gesture'
import { workbenchCopy } from '../../copy'
import type { Bar } from '../../engine/bar'
import { formatChange, formatVolume } from '../../engine/format'
import { durationText, measure } from '../../engine/measure'

const LABEL_ROOM = 72

const TONE = {
	up: { box: 'border-up bg-up/10', text: 'text-up' },
	down: { box: 'border-down bg-down/10', text: 'text-down' },
	flat: { box: 'border-muted-foreground bg-muted-foreground/10', text: 'text-foreground' },
} as const

type Props = {
	box: MeasureBox | undefined
	bars: readonly Bar[]
	step: number
	digits: number
}

export const MeasureOverlay = ({ box: measured, bars, step, digits }: Props) => {
	if (!measured) return null
	const { box, from, to } = measured
	const result = measure(bars, step, from, to)
	const tone = TONE[result.direction]
	const copy = workbenchCopy.measure
	const change = formatChange(to.price, from.price, digits)?.text
	const above = box.top > LABEL_ROOM
	return (
		<div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
			<div aria-hidden className={cn('absolute border', tone.box)} style={box} />
			<output
				className="absolute w-max -translate-x-1/2 rounded-[4px] border bg-popover px-2.5 py-1.5 text-center text-xs text-popover-foreground shadow-md"
				style={{
					left: box.left + box.width / 2,
					top: above ? box.top - LABEL_ROOM + 4 : box.top + box.height + 8,
				}}
			>
				<span className={cn('block font-data font-medium tabular-nums', tone.text)}>
					{change}
				</span>
				<span className="block text-muted-foreground">
					{copy.span(result.bars, durationText(result.seconds))}
				</span>
				{result.volume > 0 && (
					<span className="block text-muted-foreground">
						{copy.volume(formatVolume(result.volume))}
					</span>
				)}
			</output>
		</div>
	)
}
