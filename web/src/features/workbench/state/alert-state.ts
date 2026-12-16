import type { Evaluation } from '../engine/alert-eval'

import type { AlertLogEntry, AlertOptions, AlertRule } from './alert-schema'
import type { WorkbenchState } from './workbench-state'

export const LOG_LIMIT = 200

export type AlertDraft = Pick<
	AlertRule,
	| 'name'
	| 'instrumentId'
	| 'symbol'
	| 'resolution'
	| 'price'
	| 'condition'
	| 'trigger'
	| 'message'
>

const FRESH_CURSOR = { seen: undefined, reference: undefined, firedBar: undefined }

export const saveAlert = (
	state: WorkbenchState,
	draft: AlertDraft,
	editingId: string | undefined,
	newId: string,
): WorkbenchState => {
	if (editingId !== undefined && state.alerts.some((rule) => rule.id === editingId)) {
		return updateAlert(state, editingId, { ...draft, enabled: true, ...FRESH_CURSOR })
	}
	return addAlert(state, {
		...draft,
		id: newId,
		enabled: true,
		createdAt: Date.now(),
		fired: 0,
		...FRESH_CURSOR,
	})
}

export const addAlert = (state: WorkbenchState, rule: AlertRule): WorkbenchState => ({
	...state,
	alerts: [...state.alerts, rule],
})

export const updateAlert = (
	state: WorkbenchState,
	id: string,
	change: Partial<Omit<AlertRule, 'id'>>,
): WorkbenchState => ({
	...state,
	alerts: state.alerts.map((rule) => (rule.id === id ? { ...rule, ...change } : rule)),
})

export const removeAlert = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	alerts: state.alerts.filter((rule) => rule.id !== id),
})

export const clearAlertLog = (state: WorkbenchState): WorkbenchState => ({
	...state,
	alertLog: [],
})

export const setAlertOptions = (
	state: WorkbenchState,
	change: Partial<AlertOptions>,
): WorkbenchState => ({
	...state,
	alertOptions: { ...state.alertOptions, ...change },
})

export const restartAlert = (state: WorkbenchState, id: string): WorkbenchState =>
	updateAlert(state, id, {
		enabled: true,
		seen: undefined,
		reference: undefined,
		firedBar: undefined,
	})

export type FireContext = {
	describe: (fire: Evaluation['fires'][number], rule: AlertRule) => string
	now: number
	newId: () => string
}

export const applyEvaluation = (
	state: WorkbenchState,
	ruleId: string,
	evaluation: Evaluation,
	context: FireContext,
): WorkbenchState => {
	const rule = state.alerts.find((item) => item.id === ruleId)
	if (!rule) return state
	const entries: AlertLogEntry[] = evaluation.fires.map((fire) => ({
		id: context.newId(),
		ruleId: rule.id,
		name: rule.name,
		symbol: rule.symbol,
		barTime: fire.barTime,
		firedAt: context.now,
		message: context.describe(fire, rule),
	}))
	const next = updateAlert(state, ruleId, {
		...evaluation.cursor,
		enabled: rule.enabled && !evaluation.disable,
		fired: rule.fired + entries.length,
	})
	return {
		...next,
		alertLog: [...entries.toReversed(), ...state.alertLog].slice(0, LOG_LIMIT),
	}
}
