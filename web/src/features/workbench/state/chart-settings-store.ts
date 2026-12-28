import { createDocument, useDocument } from '@/shared/workspace'

import { DEFAULT_SETTINGS, parseSettings, patchSettings, resetGroup } from './chart-settings'
import type { ChartSettings, SettingsGroup } from './chart-settings'

const settings = createDocument<ChartSettings>({
	key: 'chart.settings',
	fallback: DEFAULT_SETTINGS,
	parse: parseSettings,
	legacyKey: 'nkedge-chart-settings',
})

export const chartSettingsStore = {
	get: settings.get,
	patch: <Group extends SettingsGroup>(group: Group, patch: Partial<ChartSettings[Group]>) =>
		settings.update((current) => patchSettings(current, group, patch)),
	reset: (group: SettingsGroup) => settings.update((current) => resetGroup(current, group)),
	resetAll: settings.reset,
	subscribe: (listener: () => void) => settings.subscribe(listener),
}

export const useChartSettings = () => useDocument(settings)
