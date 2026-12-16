import { analyze, hasErrors, optimize, OptimizeError } from '@nkedge/script'
import type { Optimization, StrategySettings, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { priceDigits } from './format'
import type { FrameSet } from './frames'
import { toCandles } from './run-script'

export type OptimizeJob = {
	source: string
	bars: readonly Bar[]
	step: number
	ticker: string
	params: Readonly<Record<string, Value>>
	properties: Partial<StrategySettings>
	frames: FrameSet
	grid: Readonly<Record<string, Value[]>>
	metric: string
	validation: number
	top: number
}

export const runOptimization = (
	job: OptimizeJob,
	onProgress?: (done: number, total: number) => void,
): Optimization => {
	const analysis = analyze(job.source)
	if (hasErrors(analysis)) throw new OptimizeError('invalid-script', 'The script has errors')
	return optimize(
		analysis,
		{
			candles: toCandles(job.bars),
			params: { ...job.params },
			symbol: {
				ticker: job.ticker,
				timeframeSeconds: job.step,
				mintick: 10 ** -priceDigits(job.bars.at(-1)?.close),
			},
			frames: job.frames,
		},
		job.properties,
		job.grid,
		job.metric,
		job.top,
		job.validation,
		onProgress,
	)
}
