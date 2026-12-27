import { useState } from 'react'

import { AlertForm, firstRule, withRule } from '#/notifications'
import type { IndicatorChoice, NewAlert } from '#/notifications'

import type { AlertForm as AlertFormState } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import { drawingChoices } from './use-drawing-alerts'
import type { DrawingSession } from './use-drawing-session'
import type { WorkbenchState } from '../state/workbench-state'

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	alerts: AlertFormState
	form: NonNullable<AlertFormState['alertForm']>
}

const conditionFor = ({ condition, titles, lines }: IndicatorChoice): NewAlert['condition'] => {
	const rule = titles.length === 0 && lines ? firstRule(lines) : undefined
	return rule ? withRule(condition, rule) : condition
}

export const ChartAlertForm = ({ state, data, session, alerts, form }: Props) => {
	const [choices] = useState(() => [...alerts.choices, ...drawingChoices(state, data, session)])
	const plain = alerts.initialAt(form.price ?? data.bars.at(-1)?.close)
	const about = choices.find(({ key }) => key === form.about)
	return (
		<AlertForm
			alert={form.editing}
			initial={about ? { ...plain, condition: conditionFor(about) } : plain}
			indicators={choices}
			onDone={() => alerts.setAlertForm(undefined)}
		/>
	)
}
