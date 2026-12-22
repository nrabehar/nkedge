import { resolveParams } from '@nkedge/script'
import type { Analysis, Value } from '@nkedge/script'
import { useMemo } from 'react'

import type { Bar } from '../engine/bar'
import { compileCached } from '../engine/compile-cache'
import type { DrawModel } from '../engine/render-model'
import { executeScript } from '../engine/run-script'
import type { ScriptSymbol } from '../engine/script-symbol'
import type { ScriptRun } from '../engine/run-script'
import { findScript } from '../library/script-library'
import type { Drawing, UserScript } from '../state/workbench-state'

export type DrawingReport = {
	drawing: Drawing
	name: string
	status: 'ok' | 'missing' | 'invalid' | 'failed'
	analysis: Analysis | undefined
	values: Record<string, Value>
	models: DrawModel[]
	anchors: readonly string[]
}

const CACHE_LIMIT = 256
const results = new Map<string, ScriptRun>()

const barsKey = (bars: readonly Bar[]): string => {
	const last = bars.at(-1)
	return `${String(bars.length)}:${String(bars[0]?.time)}:${String(last?.time)}:${String(last?.high)}:${String(last?.low)}:${String(last?.close)}`
}

const remembered = (key: string, compute: () => ScriptRun): ScriptRun => {
	const hit = results.get(key)
	if (hit) {
		results.delete(key)
		results.set(key, hit)
		return hit
	}
	const fresh = compute()
	results.set(key, fresh)
	const oldest = results.keys().next()
	if (results.size > CACHE_LIMIT && !oldest.done) results.delete(oldest.value)
	return fresh
}

const drawModels = (run: ScriptRun): DrawModel[] =>
	run.models.filter((model): model is DrawModel => model.kind === 'draw')

export const runDrawings = (
	drawings: readonly Drawing[],
	scripts: readonly UserScript[],
	bars: readonly Bar[],
	step: number,
	symbol: ScriptSymbol,
): DrawingReport[] => {
	const signature = barsKey(bars)
	return drawings.map((drawing): DrawingReport => {
		const report: DrawingReport = {
			drawing,
			name: '',
			status: 'missing',
			analysis: undefined,
			values: {},
			models: [],
			anchors: [],
		}
		const entry = findScript(scripts, drawing.scriptId)
		if (!entry) return report
		const compiled = compileCached(entry.source)
		report.analysis = compiled.analysis
		report.name = compiled.analysis.script.title || entry.name
		report.anchors = compiled.analysis.anchors
		if (!compiled.runnable || !compiled.tool) {
			report.status = 'invalid'
			return report
		}
		const values = resolveParams(compiled.analysis.params, drawing.params)
		report.values = values
		const key = [
			entry.source,
			JSON.stringify(drawing.anchors),
			JSON.stringify(values),
			String(step),
			symbol.ticker,
			symbol.timezone,
			signature,
		].join('\u0000')
		const run = remembered(key, () =>
			executeScript(compiled.analysis, bars, step, values, symbol, drawing.anchors),
		)
		report.status = run.error ? 'failed' : 'ok'
		report.models = drawModels(run)
		return report
	})
}

export const useDrawings = (
	drawings: readonly Drawing[],
	scripts: readonly UserScript[],
	bars: readonly Bar[],
	step: number,
	symbol: ScriptSymbol,
): DrawingReport[] =>
	useMemo(
		() => runDrawings(drawings, scripts, bars, step, symbol),
		[drawings, scripts, bars, step, symbol],
	)
