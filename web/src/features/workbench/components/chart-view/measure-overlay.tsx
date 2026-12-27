import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import { cn } from '$/cn'

import type { MeasureBox } from '../../chart/measure-gesture'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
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

export const useMeasure = (layer: RefObject<WorkbenchLayer | null>, market: string) => {
	const [box, setBox] = useState<MeasureBox>()

	useEffect(() => {
		layer.current?.onMeasure(setBox)
	}, [layer])

	useEffect(() => {
		layer.current?.clearMeasure()
	}, [layer, market])

	return box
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
			<div
				role="status"
				className="absolute w-max -translate-x-1/2 rounded-[4px] border bg-popover px-2.5 py-1.5 text-center text-xs text-popover-foreground shadow-md"
				style={{
					left: box.left + box.width / 2,
					top: above ? box.top - LABEL_ROOM + 4 : box.top + box.height + 8,
				}}
			>
				<p className={cn('font-data font-medium tabular-nums', tone.text)}>{change}</p>
				<p className="text-muted-foreground">
					{copy.span(result.bars, durationText(result.seconds))}
				</p>
				{result.volume > 0 && (
					<p className="text-muted-foreground">
						{copy.volume(formatVolume(result.volume))}
					</p>
				)}
			</div>
		</div>
	)
}
