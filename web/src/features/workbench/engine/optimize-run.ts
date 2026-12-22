import { analyze, hasErrors, optimize, OptimizeError } from '@nkedge/script'
import type { Optimization, StrategySettings, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { runSymbol } from './script-symbol'
import type { ScriptSymbol } from './script-symbol'
import type { FrameSet } from './frames'
import { toCandles } from './run-script'

export type OptimizeJob = {
	source: string
	libraries?: Readonly<Record<string, string>>
	bars: readonly Bar[]
	step: number
	symbol: ScriptSymbol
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
	const analysis = analyze(job.source, (name) => job.libraries?.[name])
	if (hasErrors(analysis)) throw new OptimizeError('invalid-script', 'The script has errors')
	return optimize(
		analysis,
		{
			candles: toCandles(job.bars),
			params: { ...job.params },
			symbol: runSymbol(job.symbol, job.step, job.bars),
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
