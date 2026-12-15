import { analyze, hasErrors, run } from '@nkedge/script'
import type { Analysis, Candle, Diagnostic, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { priceDigits } from './format'
import { NO_FRAMES } from './frames'
import type { FrameSet } from './frames'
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
	tool: boolean
	strategy: boolean
}

export const compileScript = (source: string): CompiledScript => {
	const analysis = analyze(source)
	const kind = analysis.script.kind
	const runnable = !hasErrors(analysis) && kind !== 'library'
	const diagnostics =
		!hasErrors(analysis) && kind === 'library'
			? [
					...analysis.diagnostics,
					{
						severity: 'error' as const,
						code: 'W001',
						message:
							'A library cannot be drawn on the chart. Use an indicator, a strategy or a tool.',
						span: { start: 0, end: 0 },
					},
				]
			: analysis.diagnostics
	return { analysis, diagnostics, runnable, tool: kind === 'tool', strategy: kind === 'strategy' }
}

export const toCandles = (bars: readonly Bar[]): Candle[] =>
	bars.map((bar) => ({ ...bar, time: bar.time * 1000 }))

export const executeScript = (
	analysis: Analysis,
	bars: readonly Bar[],
	step: number,
	params: Readonly<Record<string, Value>>,
	ticker: string,
	anchors: Readonly<Record<string, readonly [number, number]>> = {},
	frames: FrameSet = NO_FRAMES,
): ScriptRun => {
	if (bars.length === 0) return { models: [], error: undefined, alerts: 0 }
	const result = run(analysis, toCandles(bars), {
		params,
		anchors,
		frames,
		liveLastBar: true,
		symbol: {
			ticker,
			timeframeSeconds: step,
			mintick: 10 ** -priceDigits(bars.at(-1)?.close),
		},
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
