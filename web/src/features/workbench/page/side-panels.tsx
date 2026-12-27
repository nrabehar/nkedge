import { isSmallScreen } from '$/small-screen'
import { analysisCopy, RecommendationDetails } from '#/analysis'
import { useCan } from '#/auth'
import { BiasPanel } from '#/fundamentals'
import { SignalsPanel } from '#/signals'

import { AlertsPanel } from '../components/alerts-panel'
import { DataWindowPanel } from '../components/data-window-panel'
import { ObjectTreePanel } from '../components/object-tree-panel'
import { GuideCard } from '../components/guide-card'
import { SidePanel } from '../components/side-panel'
import { SideRail } from '../components/side-rail'
import { SymbolInfoPanel } from '../components/symbol-info-panel'
import { WatchlistPanel } from '../components/watchlist-panel'
import { priceDigits } from '../engine/format'
import { dayStats } from '../engine/symbol-info'
import {
	clearAlertLog,
	removeAlert,
	restartAlert,
	setAlertOptions,
	updateAlert,
} from '../state/alert-state'
import { setGuideOpen, useGuideOpen } from '../state/guide-store'
import { closeOtherPanels, toggleSidePanel } from '../state/toggles'
import { workbenchStore } from '../state/workbench-store'
import {
	lockedIndicatorIds,
	removeIndicator,
	toggleWatch,
	updateIndicator,
} from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { NEW_DRAWING, toWatchItem } from './helpers'
import type { AlertForm } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import type { DialogState } from './use-dialogs'
import type { DrawingSession } from './use-drawing-session'

const update = workbenchStore.update
const TASK_PANELS = {
	signals: 'signals',
	economy: 'fundamentals',
	practice: 'paper',
} as const

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	alerts: AlertForm
	dialogs: DialogState
}

export const SidePanels = ({ state, data, session, alerts, dialogs }: Props) => {
	const lockedIds = lockedIndicatorIds(state.indicators, state.drawingOptions.lockIndicators)
	const guiding = useGuideOpen()
	const signals = useCan('use_signals')
	const fundamentals = useCan('use_fundamentals')
	const instrument = data.instrument.data
	const close = (panel: keyof WorkbenchState['panels']) => () =>
		update((current) => ({ ...current, panels: { ...current.panels, [panel]: false } }))
	return (
		<>
			{state.panels.alerts && (
				<AlertsPanel
					rules={state.alerts}
					log={state.alertLog}
					options={state.alertOptions}
					scripts={state.scripts}
					onCreate={() => alerts.setAlertForm({ editing: undefined })}
					onEdit={(rule) => alerts.setAlertForm({ editing: rule })}
					onToggle={(rule) =>
						update((current) =>
							updateAlert(current, rule.id, { enabled: !rule.enabled }),
						)
					}
					onRestart={(rule) => update((current) => restartAlert(current, rule.id))}
					onRemove={(rule) => update((current) => removeAlert(current, rule.id))}
					onClearLog={() => update(clearAlertLog)}
					onOptions={(change) => update((current) => setAlertOptions(current, change))}
					onClose={close('alerts')}
				/>
			)}
			{state.panels.analysis && (
				<SidePanel title={analysisCopy.panelTitle} onClose={close('analysis')}>
					<RecommendationDetails instrumentId={state.instrumentId} />
				</SidePanel>
			)}
			{state.panels.signals && signals && (
				<SignalsPanel
					activeInstrumentId={state.instrumentId}
					onShow={(signal) =>
						update((current) => ({
							...current,
							instrumentId: signal.instrumentId,
							resolution: signal.resolution,
						}))
					}
					onClose={close('signals')}
				/>
			)}
			{state.panels.fundamentals && fundamentals && (
				<BiasPanel instrumentId={state.instrumentId} onClose={close('fundamentals')} />
			)}
			{state.panels.watchlist && (
				<WatchlistPanel
					items={state.watchlist}
					activeId={state.instrumentId}
					price={state.price}
					onSelect={(item) =>
						update((current) => ({ ...current, instrumentId: item.id }))
					}
					onRemove={(item) => update((current) => toggleWatch(current, item))}
					current={instrument && toWatchItem(instrument)}
					onFollow={(item) => update((current) => toggleWatch(current, item))}
					onFind={() => dialogs.setSearching(true)}
					onClose={close('watchlist')}
				/>
			)}
			{state.panels.objects && (
				<ObjectTreePanel
					indicators={data.reports.map((report) => ({
						id: report.instanceId,
						name: report.name || report.instanceId,
						visible: report.visible,
						locked: lockedIds.has(report.instanceId),
					}))}
					drawings={session.drawingReports
						.filter((item) => item.drawing.id !== NEW_DRAWING)
						.map((item) => ({
							id: item.drawing.id,
							name: item.name || item.drawing.scriptId,
							visible: item.drawing.visible,
							locked: item.drawing.locked,
						}))}
					selected={session.selection}
					onSelect={(id) => {
						session.setTool(undefined)
						session.setSelection(id)
					}}
					onIndicatorVisible={(id) =>
						update((current) => {
							const target = current.indicators.find((item) => item.id === id)
							return target
								? updateIndicator(current, id, { visible: !target.visible })
								: current
						})
					}
					onIndicatorLock={(id) =>
						update((current) => {
							const target = current.indicators.find((item) => item.id === id)
							return target
								? updateIndicator(current, id, { locked: !target.locked })
								: current
						})
					}
					onIndicatorRemove={(id) => update((current) => removeIndicator(current, id))}
					onDrawingVisible={(id) => {
						const target = session.stored.find((item) => item.id === id)
						if (target) session.patchDrawing(id, { visible: !target.visible })
					}}
					onDrawingLock={(id) => {
						const target = session.stored.find((item) => item.id === id)
						if (target) session.patchDrawing(id, { locked: !target.locked })
					}}
					onDrawingRemove={(id) => session.events.remove(id)}
					onAdd={() => dialogs.setAdding(true)}
					onClose={close('objects')}
				/>
			)}
			{state.panels.data && (
				<DataWindowPanel
					symbol={data.symbol}
					digits={priceDigits(data.bars.at(-1)?.close)}
					reports={data.reports}
					previousClose={data.previousCloseOf}
					onClose={close('data')}
				/>
			)}
			{state.panels.info && (
				<SymbolInfoPanel
					instrument={data.instrument.data}
					stats={dayStats(data.bars)}
					onClose={close('info')}
					digits={priceDigits(data.bars.at(-1)?.close)}
				/>
			)}
			<SideRail
				panels={state.panels}
				activeAlerts={state.alerts.filter((rule) => rule.enabled).length}
				onPanel={(panel) =>
					update((current) =>
						toggleSidePanel(
							isSmallScreen() ? closeOtherPanels(current, panel) : current,
							panel,
						),
					)
				}
				helping={guiding}
				onHelp={() => setGuideOpen(!guiding)}
			/>
			{guiding && (
				<GuideCard
					onClose={() => setGuideOpen(false)}
					onShortcuts={() => dialogs.setHelping(true)}
					onTask={(task) => {
						setGuideOpen(false)
						if (task === 'market') dialogs.setSearching(true)
						else if (task === 'alert') alerts.setAlertForm({ editing: undefined })
						else {
							const panel = TASK_PANELS[task]
							if (!state.panels[panel])
								update((current) =>
									toggleSidePanel(
										isSmallScreen()
											? closeOtherPanels(current, panel)
											: current,
										panel,
									),
								)
						}
					}}
				/>
			)}
		</>
	)
}
