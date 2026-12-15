import { IconArrowBarToRight, IconArrowsMaximize } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import type { IChartApi } from 'lightweight-charts'

import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import type { IndicatorInput } from '../chart/indicator-group'
import { WorkbenchLayer } from '../chart/workbench-layer'
import type { ChartType, CrosshairSnapshot } from '../chart/workbench-layer'
import type { Bar } from '../engine/bar'
import { useLightweightChart } from '@/shared/charts'
import type { BarsStatus } from '../hooks/use-bars'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { useWorkbenchCopy } from '../locales'

import { ChartLegend } from './chart-legend'

type ChartViewProps = {
	bars: readonly Bar[]
	status: BarsStatus
	hasInstrument: boolean
	symbol: string | undefined
	resolution: string
	digits: number
	chartType: ChartType
	volume: boolean
	inputs: IndicatorInput[]
	reports: readonly InstanceReport[]
	loadingOlder: boolean
	onNeedOlder: () => void
	onToggle: (instanceId: string) => void
	onSettings: (instanceId: string) => void
	onRemove: (instanceId: string) => void
	onRetry: () => void
}

const createLayer = (chart: IChartApi) => new WorkbenchLayer(chart)

export const ChartView = ({
	bars,
	status,
	hasInstrument,
	symbol,
	resolution,
	digits,
	chartType,
	volume,
	inputs,
	reports,
	loadingOlder,
	onNeedOlder,
	onToggle,
	onSettings,
	onRemove,
	onRetry,
}: ChartViewProps) => {
	const { toolbar, status: copy } = useWorkbenchCopy()
	const container = useRef<HTMLDivElement>(null)
	const layer = useLightweightChart(container, createLayer)
	const [snapshot, setSnapshot] = useState<CrosshairSnapshot>()
	const needOlder = useRef(onNeedOlder)

	useEffect(() => {
		needOlder.current = onNeedOlder
	}, [onNeedOlder])

	useEffect(() => {
		layer.current?.onNeedOlder(() => needOlder.current())
		layer.current?.onCrosshair(setSnapshot)
	}, [layer])

	useEffect(() => {
		layer.current?.setChartType(chartType)
	}, [layer, chartType])

	useEffect(() => {
		layer.current?.setPrecision(digits)
	}, [layer, digits])

	useEffect(() => {
		layer.current?.setVolume(volume)
	}, [layer, volume])

	useEffect(() => {
		layer.current?.setBars([...bars])
	}, [layer, bars])

	useEffect(() => {
		layer.current?.setIndicators(inputs)
	}, [layer, inputs])

	const last = snapshot?.bar
	const previous = last ? bars.findIndex((bar) => bar.time === last.time) - 1 : -1
	const previousClose = previous >= 0 ? bars[previous]?.close : undefined
	const message = !hasInstrument
		? copy.chooseInstrument
		: status === 'loading'
			? copy.loading
			: status === 'error'
				? copy.error
				: status === 'ready' && bars.length === 0
					? copy.empty
					: undefined

	return (
		<div className="relative min-h-0 flex-1">
			<div ref={container} className="absolute inset-0 overflow-hidden" />
			<ChartLegend
				symbol={symbol}
				resolution={resolution}
				digits={digits}
				snapshot={snapshot}
				previousClose={previousClose}
				showVolume={volume}
				reports={reports}
				loadingOlder={loadingOlder}
				onToggle={onToggle}
				onSettings={onSettings}
				onRemove={onRemove}
			/>
			<div className="absolute bottom-9 left-16 z-10 flex gap-1">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label={toolbar.fit}
							onClick={() => layer.current?.fitContent()}
						>
							<IconArrowsMaximize />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.fit}</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label={toolbar.latest}
							onClick={() => layer.current?.scrollToLatest()}
						>
							<IconArrowBarToRight />
						</Button>
					</TooltipTrigger>
					<TooltipContent>{toolbar.latest}</TooltipContent>
				</Tooltip>
			</div>
			{message && (
				<div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/70 text-sm text-muted-foreground">
					<p>{message}</p>
					{hasInstrument && status === 'error' && (
						<Button variant="outline" size="sm" onClick={onRetry}>
							{copy.retry}
						</Button>
					)}
					{!hasInstrument && <p className="text-xs">{copy.chooseInstrumentHint}</p>}
				</div>
			)}
		</div>
	)
}
