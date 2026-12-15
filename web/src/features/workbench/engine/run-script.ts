import { analyze, hasErrors, run } from '@nkedge/script'
import type { Analysis, Candle, Diagnostic, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { buildRenderModels } from './render-model'
import type { RenderModel } from './render-model'

export type ScriptRun = {
	models: RenderModel[]
	error: { code: string; message: string; bar: number } | undefined
	alerts: number
}

export type CompiledScript = {
	analysis: Analysis
	diagnostics: readonly Diagnostic[]
	runnable: boolean
}

export const compileScript = (source: string): CompiledScript => {
	const analysis = analyze(source)
	const runnable = !hasErrors(analysis) && analysis.script.kind === 'indicator'
	const diagnostics =
		!hasErrors(analysis) && analysis.script.kind !== 'indicator'
			? [
					...analysis.diagnostics,
					{
						severity: 'error' as const,
						code: 'W001',
						message: `A ${analysis.script.kind} cannot be drawn on the chart yet. Use an indicator.`,
						span: { start: 0, end: 0 },
					},
				]
			: analysis.diagnostics
	return { analysis, diagnostics, runnable }
}

export const toCandles = (bars: readonly Bar[]): Candle[] =>
	bars.map((bar) => ({ ...bar, time: bar.time * 1000 }))

export const executeScript = (
	analysis: Analysis,
	bars: readonly Bar[],
	step: number,
	params: Readonly<Record<string, Value>>,
	ticker: string,
): ScriptRun => {
	if (bars.length === 0) return { models: [], error: undefined, alerts: 0 }
	const result = run(analysis, toCandles(bars), {
		params,
		liveLastBar: true,
		symbol: { ticker, timeframeSeconds: step },
	})
	return {
		models: buildRenderModels(
			result.outputs,
			bars.map((bar) => bar.time),
			step,
		),
		error: result.error,
		alerts: result.alerts.length,
	}
}
