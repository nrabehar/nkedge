import { plainValue, resolveParams } from '@nkedge/script'
import type { Analysis, BacktestResult, Diagnostic, StrategySettings, Value } from '@nkedge/script'
import { useEffect, useMemo, useState } from 'react'

import type { IndicatorInput } from '../chart/indicator-group'
import type { Bar } from '../engine/bar'
import { compileCached } from '../engine/compile-cache'
import { requestFeeds, useFeedRows } from '../engine/feed-store'
import { createTickCounter } from '../engine/live-ticks'
import { frameCodes, NO_FRAMES } from '../engine/frames'
import type { FrameSet } from '../engine/frames'
import type { ResolutionCode } from '../engine/resolutions'
import { executeStrategy, strategySettings } from '../engine/run-strategy'
import type { StrategyRun } from '../engine/run-strategy'
import type { ScriptSymbol } from '../engine/script-symbol'
import { executeScript } from '../engine/run-script'
import type { LogLine } from '../engine/run-script'
import { findScript } from '../library/script-library'
import type { IndicatorInstance, UserScript } from '../state/workbench-state'
import { useChartSettings } from '../state/chart-settings-store'

export type InstanceReport = {
	instanceId: string
	name: string
	summary: string
	visible: boolean
	status: 'ok' | 'missing' | 'invalid' | 'failed'
	message: string | undefined
	analysis: Analysis | undefined
	diagnostics: readonly Diagnostic[]
	values: Record<string, Value>
	precision: number | undefined
	strategy: boolean
	source: string | undefined
	result: BacktestResult | undefined
	properties: StrategySettings | undefined
	traces: readonly LogLine[]
}

const summarize = (analysis: Analysis, values: Record<string, Value>): string =>
	analysis.params
		.filter((param) => param.kind !== 'color' && param.kind !== 'bool' && param.kind !== 'text')
		.map((param) => String(plainValue(values[param.name] ?? param.defaultValue)))
		.join(', ')

const baseReport = (instance: IndicatorInstance): InstanceReport => ({
	instanceId: instance.id,
	name: '',
	summary: '',
	visible: instance.visible,
	status: 'missing',
	message: undefined,
	analysis: undefined,
	diagnostics: [],
	values: {},
	precision: undefined,
	strategy: false,
	source: undefined,
	result: undefined,
	properties: undefined,
	traces: [],
})

export const useIndicatorInputs = (
	indicators: readonly IndicatorInstance[],
	scripts: readonly UserScript[],
	bars: readonly Bar[],
	step: number,
	symbol: ScriptSymbol,
	frames: FrameSet = NO_FRAMES,
): { inputs: IndicatorInput[]; reports: InstanceReport[] } => {
	const feeds = useFeedRows()
	const { winColor, lossColor } = useChartSettings().trading
	const colors = useMemo(() => ({ win: winColor, loss: lossColor }), [winColor, lossColor])
	const [countTicks] = useState(createTickCounter)
	const executions = countTicks(bars)
	const computed = useMemo(() => {
		const wanted = new Set<string>()
		const inputs: IndicatorInput[] = []
		const reports: InstanceReport[] = []
		for (const instance of indicators) {
			const report = baseReport(instance)
			const entry = findScript(scripts, instance.scriptId)
			if (!entry) {
				reports.push(report)
				continue
			}
			report.name = entry.name
			report.source = entry.source
			const compiled = compileCached(entry.source)
			report.analysis = compiled.analysis
			report.precision = compiled.analysis.script.precision
			report.diagnostics = compiled.diagnostics
			report.name = compiled.analysis.script.title || entry.name
			if (!compiled.runnable || compiled.tool) {
				report.status = 'invalid'
				reports.push(report)
				continue
			}
			const values = resolveParams(compiled.analysis.params, instance.params)
			report.values = values
			report.summary = summarize(compiled.analysis, values)
			const result: StrategyRun = compiled.strategy
				? executeStrategy(
						compiled.analysis,
						bars,
						step,
						values,
						symbol,
						colors,
						instance.properties,
						frames,
						feeds,
						executions,
					)
				: {
						...executeScript(
							compiled.analysis,
							bars,
							step,
							values,
							symbol,
							{},
							frames,
							feeds,
							executions,
						),
						result: undefined,
					}
			for (const url of result.feeds ?? []) wanted.add(url)
			if (compiled.strategy) {
				report.strategy = true
				report.properties = strategySettings(compiled.analysis, instance.properties)
				report.result = result.result
			}
			report.traces = result.traces ?? []
			report.status = result.error ? 'failed' : 'ok'
			report.message = result.error?.message
			reports.push(report)
			if (instance.visible) {
				inputs.push({
					instanceId: instance.id,
					overlay: compiled.analysis.script.overlay,
					precision: compiled.analysis.script.precision,
					models: result.models,
				})
			}
		}
		return { inputs, reports, wanted: [...wanted] }
	}, [indicators, scripts, bars, step, symbol, frames, feeds, executions, colors])
	useEffect(() => {
		requestFeeds(computed.wanted)
	}, [computed.wanted])
	return { inputs: computed.inputs, reports: computed.reports }
}

const sameCodes = (a: readonly ResolutionCode[], b: readonly ResolutionCode[]): boolean =>
	a.length === b.length && a.every((code, index) => code === b[index])

export const useRequiredFrames = (
	indicators: readonly IndicatorInstance[],
	scripts: readonly UserScript[],
	step: number,
): readonly ResolutionCode[] => {
	const computed = useMemo(() => {
		const codes = new Set<ResolutionCode>()
		for (const instance of indicators) {
			const entry = findScript(scripts, instance.scriptId)
			if (!entry) continue
			const compiled = compileCached(entry.source)
			if (!compiled.runnable || compiled.tool) continue
			const values = resolveParams(compiled.analysis.params, instance.params)
			for (const code of frameCodes(compiled.analysis, values, step)) codes.add(code)
		}
		return [...codes].toSorted()
	}, [indicators, scripts, step])
	const [stable, setStable] = useState(computed)
	if (!sameCodes(stable, computed)) setStable(computed)
	return stable
}
