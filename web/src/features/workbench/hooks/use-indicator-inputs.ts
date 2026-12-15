import { resolveParams } from '@nkedge/script'
import type { Analysis, Diagnostic, Value } from '@nkedge/script'
import { useMemo } from 'react'

import type { IndicatorInput } from '../chart/indicator-group'
import type { Bar } from '../engine/bar'
import { compileScript, executeScript } from '../engine/run-script'
import type { CompiledScript } from '../engine/run-script'
import { findScript } from '../library/script-library'
import type { IndicatorInstance, UserScript } from '../state/workbench-state'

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
}

const CACHE_LIMIT = 64
const cache = new Map<string, CompiledScript>()

export const compileCached = (source: string): CompiledScript => {
	const hit = cache.get(source)
	if (hit) {
		cache.delete(source)
		cache.set(source, hit)
		return hit
	}
	const compiled = compileScript(source)
	cache.set(source, compiled)
	const oldest = cache.keys().next()
	if (cache.size > CACHE_LIMIT && !oldest.done) cache.delete(oldest.value)
	return compiled
}

const summarize = (analysis: Analysis, values: Record<string, Value>): string =>
	analysis.params
		.filter((param) => param.kind !== 'color' && param.kind !== 'bool' && param.kind !== 'text')
		.map((param) => String(values[param.name] ?? param.defaultValue))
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
})

export const useIndicatorInputs = (
	indicators: readonly IndicatorInstance[],
	scripts: readonly UserScript[],
	bars: readonly Bar[],
	step: number,
	ticker: string,
): { inputs: IndicatorInput[]; reports: InstanceReport[] } =>
	useMemo(() => {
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
			const compiled = compileCached(entry.source)
			report.analysis = compiled.analysis
			report.precision = compiled.analysis.script.precision
			report.diagnostics = compiled.diagnostics
			report.name = compiled.analysis.script.title || entry.name
			if (!compiled.runnable) {
				report.status = 'invalid'
				reports.push(report)
				continue
			}
			const values = resolveParams(compiled.analysis.params, instance.params)
			report.values = values
			report.summary = summarize(compiled.analysis, values)
			const result = executeScript(compiled.analysis, bars, step, values, ticker)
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
		return { inputs, reports }
	}, [indicators, scripts, bars, step, ticker])
