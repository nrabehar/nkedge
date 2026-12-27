import { memo } from 'react'

import { AlertForm } from '#/notifications'

import { ChartSettingsDialog } from '../components/chart-settings-dialog'
import { IndicatorSettingsDialog } from '../components/indicator-settings-dialog'
import { IndicatorsDialog } from '../components/indicators-dialog'
import { ShortcutsDialog } from '../components/shortcuts-dialog'
import { CommandBar } from '../components/command-bar'
import { SHORTCUTS, shortcutKeys } from '../engine/shortcuts'
import type { ShortcutId } from '../engine/shortcuts'
import { SymbolSearchDialog } from '../components/symbol-search-dialog'
import { workbenchCopy } from '../copy'
import { addCompare } from '../state/compare-state'
import { chartSettingsStore } from '../state/chart-settings-store'
import { workbenchStore } from '../state/workbench-store'
import { toggleWatch } from '../state/watch-state'
import { updateIndicator } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { addScript, sameShallow, toWatchItem } from './helpers'
import type { AlertForm as AlertFormState } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import type { DialogState } from './use-dialogs'
import type { DrawingSession } from './use-drawing-session'
import type { IndicatorSettings } from './use-indicator-settings'
import type { ScriptActions } from './use-script-actions'

const update = workbenchStore.update

const toggleWatched = (item: Parameters<typeof toWatchItem>[0]) =>
	update((current) => toggleWatch(current, toWatchItem(item)))

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	alerts: AlertFormState
	dialogs: DialogState
	scripts: ScriptActions
	indicatorSettings: IndicatorSettings
	shortcuts: Readonly<Record<ShortcutId, () => boolean>>
}

const COMMAND_SKIP: ReadonlySet<ShortcutId> = new Set([
	'search',
	'redoShift',
	'helpMod',
	'replayForward',
	'replayBack',
	'replayPlay',
])

const PageDialogsView = ({
	state,
	data,
	session,
	alerts,
	dialogs,
	scripts,
	indicatorSettings,
	shortcuts,
}: Props) => {
	const symbolSearchCopy = workbenchCopy.symbolSearch
	const watched = new Set(state.watchlist.map((item) => item.id))
	const target = session.drawingTarget
	const { settingsFor } = indicatorSettings
	return (
		<>
			{alerts.alertForm && (
				<AlertForm
					alert={alerts.alertForm.editing}
					initial={alerts.initialAt(alerts.alertForm.price ?? data.bars.at(-1)?.close)}
					indicators={alerts.choices}
					onDone={() => alerts.setAlertForm(undefined)}
				/>
			)}
			<ChartSettingsDialog open={dialogs.configuring} onOpenChange={dialogs.setConfiguring} />
			<ShortcutsDialog open={dialogs.helping} onClose={() => dialogs.setHelping(false)} />
			<CommandBar
				key={dialogs.commandText}
				initial={dialogs.commandText}
				open={dialogs.commanding}
				onOpenChange={dialogs.setCommanding}
				onInstrument={scripts.selectInstrument}
				onInterval={(resolution) => update((current) => ({ ...current, resolution }))}
				onIndicators={(ids) =>
					update((current) => ids.reduce((next, id) => addScript(next, id), current))
				}
				actions={SHORTCUTS.filter((shortcut) => !COMMAND_SKIP.has(shortcut.id)).map(
					(shortcut) => ({
						id: shortcut.id,
						label: workbenchCopy.shortcuts.actions[shortcut.id],
						hint: shortcutKeys(shortcut).join(' '),
						run: () => {
							shortcuts[shortcut.id]()
						},
					}),
				)}
			/>
			<SymbolSearchDialog
				open={dialogs.searching}
				onOpenChange={dialogs.setSearching}
				watched={watched}
				onSelect={scripts.selectInstrument}
				onToggleWatch={toggleWatched}
			/>
			<SymbolSearchDialog
				open={dialogs.comparing}
				onOpenChange={dialogs.setComparing}
				title={symbolSearchCopy.compareTitle}
				watched={watched}
				onSelect={(item) =>
					update((current) =>
						addCompare(
							current,
							toWatchItem(item),
							chartSettingsStore.get().trading.maxCompare,
						),
					)
				}
				onToggleWatch={toggleWatched}
			/>
			<IndicatorsDialog
				key={dialogs.addingFrom ?? 'all'}
				category={dialogs.addingFrom}
				open={dialogs.adding}
				onOpenChange={dialogs.setAdding}
				scripts={state.scripts}
				onAdd={(id) => update((current) => addScript(current, id))}
			/>
			<IndicatorSettingsDialog
				report={target}
				onClose={() => session.setDrawingSettings(undefined)}
				onChange={(name, value) => {
					if (
						!target ||
						typeof value === 'object' ||
						value === null ||
						value === undefined
					)
						return
					session.patchDrawing(target.drawing.id, {
						params: { ...target.drawing.params, [name]: value },
					})
				}}
				onReset={() => {
					if (target) session.patchDrawing(target.drawing.id, { params: {} })
				}}
			/>
			<IndicatorSettingsDialog
				report={indicatorSettings.settings}
				onClose={() => indicatorSettings.setSettingsFor(undefined)}
				onChange={indicatorSettings.changeParam}
				onProperties={(change) => {
					if (!settingsFor) return
					update((current) => {
						const item = current.indicators.find((entry) => entry.id === settingsFor)
						return item
							? updateIndicator(current, settingsFor, {
									properties: { ...item.properties, ...change },
								})
							: current
					})
				}}
				onReset={() => {
					if (settingsFor) {
						update((current) =>
							updateIndicator(current, settingsFor, {
								params: {},
								properties: undefined,
							}),
						)
					}
				}}
			/>
		</>
	)
}

export const PageDialogs = memo(
	PageDialogsView,
	(previous, next) =>
		previous.state === next.state &&
		previous.alerts.alertForm === next.alerts.alertForm &&
		previous.alerts.choices === next.alerts.choices &&
		previous.session.drawingTarget === next.session.drawingTarget &&
		previous.scripts.selectInstrument === next.scripts.selectInstrument &&
		previous.indicatorSettings.settings === next.indicatorSettings.settings &&
		previous.indicatorSettings.settingsFor === next.indicatorSettings.settingsFor &&
		sameShallow(previous.dialogs, next.dialogs),
)
