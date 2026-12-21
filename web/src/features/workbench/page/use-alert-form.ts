import { useMemo, useState } from 'react'

import { scriptChoices } from '../engine/alert-choices'
import type { AlertRule } from '../state/alert-schema'
import { useChartSettings } from '../state/chart-settings-store'
import type { WorkbenchState } from '../state/workbench-state'

export const useAlertForm = (state: WorkbenchState, symbol: string | undefined) => {
	const [alertForm, setAlertForm] = useState<{ editing: AlertRule | undefined; price?: number }>()

	const { lines, onlyActive } = useChartSettings().alerts

	const markers = useMemo(
		() =>
			lines
				? state.alerts.flatMap((rule) =>
						(rule.enabled || !onlyActive) &&
						rule.instrumentId === state.instrumentId &&
						rule.condition.kind === 'price'
							? [{ price: rule.condition.level, title: rule.name }]
							: [],
					)
				: [],
		[state.alerts, state.instrumentId, lines, onlyActive],
	)

	const alertContext = useMemo(() => {
		const editingRule = alertForm?.editing
		if (editingRule) {
			return {
				instrumentId: editingRule.instrumentId,
				symbol: editingRule.symbol,
				resolution: editingRule.resolution,
				price: editingRule.price,
			}
		}
		return state.instrumentId !== undefined && symbol !== undefined
			? {
					instrumentId: state.instrumentId,
					symbol,
					resolution: state.resolution,
					price: state.price,
				}
			: undefined
	}, [alertForm, state.instrumentId, state.resolution, state.price, symbol])

	const alertChoices = useMemo(() => {
		const existing = alertForm?.editing?.condition
		return scriptChoices(
			state.indicators,
			state.scripts,
			existing?.kind === 'script' ? existing : undefined,
		)
	}, [alertForm, state.indicators, state.scripts])

	return { alertForm, setAlertForm, markers, alertContext, alertChoices }
}

export type AlertForm = ReturnType<typeof useAlertForm>
