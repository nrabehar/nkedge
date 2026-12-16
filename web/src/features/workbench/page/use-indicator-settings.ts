import { useState } from 'react'
import type { Value } from '@nkedge/script'

import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { workbenchStore } from '../state/workbench-store'
import { updateIndicator } from '../state/workbench-state'

const update = workbenchStore.update

export const useIndicatorSettings = (reports: readonly InstanceReport[]) => {
	const [settingsFor, setSettingsFor] = useState<string>()
	const settings = reports.find((report) => report.instanceId === settingsFor)

	const changeParam = (name: string, value: Value) => {
		if (!settingsFor || typeof value === 'object' || value === null || value === undefined)
			return
		update((current) => {
			const target = current.indicators.find((item) => item.id === settingsFor)
			return target
				? updateIndicator(current, settingsFor, {
						params: { ...target.params, [name]: value },
					})
				: current
		})
	}

	return { settingsFor, setSettingsFor, settings, changeParam }
}

export type IndicatorSettings = ReturnType<typeof useIndicatorSettings>
