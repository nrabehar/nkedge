import { analyze, hasErrors, run } from '@nkedge/script'
import type { Analysis, Candle, Diagnostic, TraceEvent, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { feedRows } from './feed-store'
import type { FeedSet } from './feed-store'
import { NO_EXECUTIONS } from './live-ticks'
import type { Executions } from './live-ticks'
import { resolveLibrary } from './library-registry'
import { missingShapes } from './shape-feeds'
import { runSymbol } from './script-symbol'
import type { ScriptSymbol } from './script-symbol'
import { NO_FRAMES } from './frames'
import type { FrameSet } from './frames'
import { buildRenderModels } from './render-model'
import type { RenderModel } from './render-model'

export type ScriptRun = {
	models: RenderModel[]
	error: { code: string; message: string; bar: number } | undefined
	alerts: number
	feeds?: string[]
	traces?: LogLine[]
}

export type LogLine = {
	time: number
	title: string
	message: string
	level: 'info' | 'warn' | 'error'
}

export const logLines = (traces: readonly TraceEvent[], bars: readonly Bar[]): LogLine[] =>
	traces.map((item) => ({
		time: bars[item.bar]?.time ?? 0,
		title: item.title,
		message: item.message,
		level: item.level,
	}))

export type CompiledScript = {
	analysis: Analysis
	diagnostics: readonly Diagnostic[]
	runnable: boolean
	tool: boolean
	strategy: boolean
}

export const compileScript = (source: string): CompiledScript => {
	const analysis = analyze(source, resolveLibrary)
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
	symbol: ScriptSymbol,
	anchors: Readonly<Record<string, readonly [number, number]>> = {},
	frames: FrameSet = NO_FRAMES,
	feeds: FeedSet = feedRows(),
	executions: Executions = NO_EXECUTIONS,
): ScriptRun => {
	if (bars.length === 0) return { models: [], error: undefined, alerts: 0 }
	const attempt = (given: FeedSet) =>
		run(analysis, toCandles(bars), {
			params,
			anchors,
			frames,
			liveLastBar: true,
			feeds: given,
			executions,
			symbol: runSymbol(symbol, step, bars),
		})
	let result = attempt(feeds)
	const shapes = missingShapes(result.feeds, feeds, bars, step)
	if (shapes) result = attempt({ ...feeds, ...shapes })
	return {
		models: buildRenderModels(
			result.outputs,
			bars.map((bar) => bar.time),
			step,
		),
		error: result.error,
		alerts: result.alerts.length,
		traces: logLines(result.traces, bars),
		feeds: result.feeds,
	}
}
