import { memo } from 'react'

import { downloadBlob } from '../engine/download'
import { barsToCsv } from '../engine/export-csv'
import { findScript } from '../library/script-library'
import { applyTemplate, removeTemplate, saveTemplate } from '../state/template-state'
import { workbenchStore } from '../state/workbench-store'
import type { WorkbenchState } from '../state/workbench-state'
import { LayoutMenu } from '../components/layout-menu'
import {
	applySavedLayout,
	removeSavedLayout,
	saveLayout,
	setLayout,
	setSync,
} from '../state/layout-state'
import { TemplatesMenu } from '../components/templates-menu'
import { TopToolbar } from '../components/top-toolbar'
import { TickerReadout } from '../components/ticker-readout'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { chartSettingsStore, useChartSettings } from '../state/chart-settings-store'

import { sameShallow } from './helpers'
import type { AlertForm } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import type { DialogState } from './use-dialogs'

const update = workbenchStore.update

type Props = {
	state: WorkbenchState
	data: ChartData
	dialogs: DialogState
	alerts: AlertForm
}

const TopBarView = ({ state, data, dialogs, alerts }: Props) => {
	const { replay } = data
	const settings = useChartSettings()
	const details = useInstrumentDetails(state.instrumentId)
	return (
		<TopToolbar
			readout={
				<TickerReadout
					instrument={data.instrument.data}
					bars={data.bars}
					precision={settings.symbol.precision}
					timezone={settings.symbol.timezone}
					status={details.data?.status}
					showPrice={settings.interface.headerPrice}
					showStatus={settings.interface.headerStatus}
					onSearch={() => dialogs.setSearching(true)}
				/>
			}
			resolution={state.resolution}
			chartType={state.chartType}
			price={state.price}
			volume={state.volume}
			replayActive={replay.state.active}
			onCompare={() => dialogs.setComparing(true)}
			onUndo={workbenchStore.undo}
			onRedo={workbenchStore.redo}
			onResolution={(resolution) => update((current) => ({ ...current, resolution }))}
			onChartType={(chartType) => update((current) => ({ ...current, chartType }))}
			onPrice={(price) => update((current) => ({ ...current, price }))}
			onVolume={() => update((current) => ({ ...current, volume: !current.volume }))}
			onIndicators={() => dialogs.setAdding(true)}
			onReplay={() => (replay.state.active ? replay.stop() : replay.start())}
			onAlert={() => alerts.setAlertForm({ editing: undefined })}
			onExport={() =>
				downloadBlob(
					`${data.symbol ?? 'chart'}-${state.resolution}.csv`,
					new Blob([barsToCsv(data.getBars())], { type: 'text/csv' }),
				)
			}
			onShortcuts={() => dialogs.setHelping(true)}
			onChartSettings={() => dialogs.setConfiguring(true)}
			layout={
				<LayoutMenu
					layout={state.layout}
					sync={state.sync}
					saved={state.layouts}
					onSave={(name) =>
						update((current) =>
							saveLayout(
								current,
								name,
								crypto.randomUUID(),
								chartSettingsStore.get().data.savedLayouts,
							),
						)
					}
					onApply={(id) => update((current) => applySavedLayout(current, id))}
					onRemove={(id) => update((current) => removeSavedLayout(current, id))}
					onLayout={(layout) => update((current) => setLayout(current, layout))}
					onSync={(key, value) => update((current) => setSync(current, key, value))}
				/>
			}
			templates={
				<TemplatesMenu
					templates={state.templates}
					onSave={(name) =>
						update((current) =>
							saveTemplate(
								current,
								name,
								crypto.randomUUID(),
								chartSettingsStore.get().data.savedTemplates,
							),
						)
					}
					onApply={(id) =>
						update((current) =>
							applyTemplate(
								current,
								id,
								(scriptId) => findScript(current.scripts, scriptId) !== undefined,
								() => crypto.randomUUID(),
							),
						)
					}
					onRemove={(id) => update((current) => removeTemplate(current, id))}
				/>
			}
		/>
	)
}

export const TopBar = memo(
	TopBarView,
	(previous, next) =>
		previous.state === next.state &&
		previous.data.instrument === next.data.instrument &&
		previous.data.bars === next.data.bars &&
		previous.data.replay.state === next.data.replay.state &&
		previous.data.replay.start === next.data.replay.start &&
		previous.data.replay.stop === next.data.replay.stop &&
		previous.alerts.setAlertForm === next.alerts.setAlertForm &&
		sameShallow(previous.dialogs, next.dialogs),
)
