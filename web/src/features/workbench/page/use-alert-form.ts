import { useMemo, useState } from 'react'

import { useAlerts, useRemoveAlert, useUpdateAlert } from '#/notifications'
import type { NewAlert, ServerAlert } from '#/notifications'

import type { AlertBook } from '../components/chart-view/alert-lines'
import { workbenchCopy } from '../copy'
import { indicatorChoices } from '../engine/alert-choices'
import { priceDigits } from '../engine/format'
import { useChartSettings } from '../state/chart-settings-store'
import type { WorkbenchState } from '../state/workbench-state'

const NONE: readonly ServerAlert[] = []

export const useAlertForm = (state: WorkbenchState) => {
	const [alertForm, setAlertForm] = useState<{
		editing: ServerAlert | undefined
		price?: number
		about?: string
	}>()
	const { lines, onlyActive } = useChartSettings().alerts
	const all = useAlerts().data ?? NONE
	const { mutate: change } = useUpdateAlert()
	const { mutate: remove } = useRemoveAlert()
	const { instrumentId, indicators, scripts, price } = state

	const book = useMemo(
		(): AlertBook => ({
			alerts: lines
				? all.filter(
						(alert) =>
							alert.instrumentId === instrumentId &&
							alert.condition.kind === 'price' &&
							(alert.enabled || !onlyActive),
					)
				: NONE,
			onMove: (alert, level) => {
				if (alert.condition.kind !== 'price') return
				change({ id: alert.id, patch: { condition: { ...alert.condition, level } } })
			},
			onRemove: (alert) => remove(alert.id),
		}),
		[all, instrumentId, lines, onlyActive, change, remove],
	)

	const choices = useMemo(
		() =>
			indicatorChoices(
				indicators,
				scripts,
				price,
				workbenchCopy.alerts.sources,
				workbenchCopy.alerts.price,
			),
		[indicators, scripts, price],
	)

	const initialAt = (level: number | undefined): NewAlert => ({
		name: '',
		instrumentId: instrumentId ?? null,
		resolution: state.resolution,
		condition: {
			kind: 'price',
			level: level === undefined ? 0 : Number(level.toFixed(priceDigits(level))),
			direction: 'crossing',
			price,
		},
	})

	return {
		alertForm,
		setAlertForm,
		book,
		choices,
		initialAt,
		active: all.filter((alert) => alert.enabled && alert.instrumentId === instrumentId).length,
	}
}

export type AlertForm = ReturnType<typeof useAlertForm>
