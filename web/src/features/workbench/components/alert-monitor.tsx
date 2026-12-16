import type { AlertOptions, AlertRule } from '../state/alert-schema'
import type { UserScript } from '../state/workbench-state'

import { AlertWatcher } from './alert-watcher'

type AlertMonitorProps = {
	rules: readonly AlertRule[]
	scripts: readonly UserScript[]
	options: AlertOptions
}

export const AlertMonitor = ({ rules, scripts, options }: AlertMonitorProps) =>
	rules
		.filter((rule) => rule.enabled)
		.map((rule) => (
			<AlertWatcher key={rule.id} rule={rule} scripts={scripts} options={options} />
		))
