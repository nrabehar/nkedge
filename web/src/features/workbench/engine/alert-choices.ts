import type { Analysis } from '@nkedge/script'

import { findScript } from '../library/script-library'
import type { ScriptCondition } from '../state/alert-schema'
import type { IndicatorInstance, UserScript } from '../state/workbench-state'

import { alertTitles } from './alert-events'
import { compileCached } from './compile-cache'

export type ScriptChoice = {
	key: string
	scriptId: string
	name: string
	analysis: Analysis
	strategy: boolean
	params: ScriptCondition['params']
}

const choiceOf = (
	key: string,
	scriptId: string,
	params: ScriptCondition['params'],
	scripts: readonly UserScript[],
): ScriptChoice | undefined => {
	const entry = findScript(scripts, scriptId)
	if (!entry) return undefined
	const compiled = compileCached(entry.source)
	if (!compiled.runnable || compiled.tool) return undefined
	return {
		key,
		scriptId,
		name: compiled.analysis.script.title || entry.name,
		analysis: compiled.analysis,
		strategy: compiled.strategy,
		params,
	}
}

export const scriptChoices = (
	indicators: readonly IndicatorInstance[],
	scripts: readonly UserScript[],
	existing?: ScriptCondition,
): ScriptChoice[] => {
	const choices = indicators.flatMap((instance) => {
		const choice = choiceOf(instance.id, instance.scriptId, instance.params, scripts)
		return choice ? [choice] : []
	})
	if (existing && !choices.some((item) => item.scriptId === existing.scriptId)) {
		const choice = choiceOf(
			`rule:${existing.scriptId}`,
			existing.scriptId,
			existing.params,
			scripts,
		)
		if (choice) choices.push(choice)
	}
	return choices
}

export const choicesFor = (
	choices: readonly ScriptChoice[],
	source: ScriptCondition['source'],
): ScriptChoice[] =>
	choices.filter((item) =>
		source === 'orders' ? item.strategy : alertTitles(item.analysis, 'alerts').length > 0,
	)
