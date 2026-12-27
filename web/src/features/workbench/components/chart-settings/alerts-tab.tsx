import { Link } from '@tanstack/react-router'

import { Button } from '@ui/button'

import { workbenchCopy } from '../../copy'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Section, Toggle } from '../settings-fields'

export const AlertsTab = () => {
	const copy = workbenchCopy.chartSettings
	const { alerts } = useChartSettings()
	const { patch } = chartSettingsStore
	return (
		<Section title={copy.alerts.visibility}>
			<Toggle
				label={copy.alerts.lines}
				checked={alerts.lines}
				onChange={(lines) => patch('alerts', { lines })}
			/>
			<Toggle
				label={copy.alerts.onlyActive}
				checked={alerts.onlyActive}
				onChange={(onlyActive) => patch('alerts', { onlyActive })}
			/>
			<Button asChild variant="outline" size="sm" className="w-fit">
				<Link to="/notifications" search={{ tab: 'settings' }}>
					{copy.alerts.reach}
				</Link>
			</Button>
		</Section>
	)
}
