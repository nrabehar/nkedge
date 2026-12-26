import { Button } from '@ui/button'

import { workbenchCopy } from '../../copy'
import { playBeep } from '../../engine/alert-notify'
import {
	MAX_PITCH,
	MAX_POLL_SECONDS,
	MAX_SOUND_LENGTH,
	MIN_PITCH,
	MIN_SOUND_LENGTH,
} from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Section, Toggle } from '../settings-fields'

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
			<Amount
				label={copy.alerts.poll}
				value={alerts.poll}
				min={2}
				max={MAX_POLL_SECONDS}
				suffix={copy.data.seconds}
				onChange={(poll) => patch('alerts', { poll })}
			/>
			<Amount
				label={copy.alerts.pitch}
				value={alerts.pitch}
				min={MIN_PITCH}
				max={MAX_PITCH}
				suffix={copy.alerts.hertz}
				onChange={(pitch) => patch('alerts', { pitch })}
			/>
			<Amount
				label={copy.alerts.volume}
				value={alerts.volume}
				min={0}
				max={100}
				suffix={copy.canvas.percent}
				onChange={(volume) => patch('alerts', { volume })}
			/>
			<Amount
				label={copy.alerts.length}
				value={alerts.length}
				min={MIN_SOUND_LENGTH}
				max={MAX_SOUND_LENGTH}
				suffix={copy.trading.milliseconds}
				onChange={(length) => patch('alerts', { length })}
			/>
			<Button variant="outline" size="sm" className="w-fit" onClick={() => playBeep(alerts)}>
				{copy.alerts.test}
			</Button>
		</Section>
	)
}
