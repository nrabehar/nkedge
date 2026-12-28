import { useQueryClient } from '@tanstack/react-query'

import { SHORTCUT_TOOLS } from '../engine/shortcuts'
import type { ShortcutId } from '../engine/shortcuts'
import { knownQuotes } from '../hooks/use-quotes'
import { useShortcuts } from '../hooks/use-shortcuts'
import { useTypeToSearch } from '../hooks/use-type-to-search'
import {
	invertScale,
	resetScale,
	toggleDrawingOption,
	toggleScaleMode,
	toggleSidePanel,
} from '../state/toggles'
import type { PanelName } from '../state/toggles'
import { neighbour, sortedWatch, watchedIn } from '../state/watch-state'
import { workbenchStore } from '../state/workbench-store'

import { always } from './helpers'
import type { AlertForm } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import type { DialogState } from './use-dialogs'
import type { DrawingSession } from './use-drawing-session'

const update = workbenchStore.update

const togglePanelOf = (name: PanelName) => update((current) => toggleSidePanel(current, name))

export const usePageShortcuts = (
	data: ChartData,
	session: DrawingSession,
	alerts: AlertForm,
	dialogs: DialogState,
) => {
	const { replay } = data
	const client = useQueryClient()
	const visit = (direction: 1 | -1) => () => {
		const state = workbenchStore.get()
		const items = watchedIn(state)
		const quotes = knownQuotes(
			client,
			items.map((item) => item.id),
			state.price,
		)
		const sorted = sortedWatch(items, state.watchView.sort, quotes)
		const instrumentId = neighbour(sorted, state.instrumentId, direction)
		if (instrumentId === undefined) return false
		update((current) => ({ ...current, instrumentId }))
		return true
	}
	const replayOnly = (action: () => void) => () => {
		if (!replay.state.active) return false
		action()
		return true
	}
	const shortcuts: Record<ShortcutId, () => boolean> = {
		undo: always(workbenchStore.undo),
		redo: always(workbenchStore.redo),
		redoShift: always(workbenchStore.redo),
		search: always(() => dialogs.setCommanding(true)),
		indicators: always(() => dialogs.setAdding(true)),
		alert: always(() => alerts.setAlertForm({ editing: undefined })),
		replay: always(() => (replay.state.active ? replay.stop() : replay.start())),
		editor: always(() => togglePanelOf('editor')),
		tester: always(() => togglePanelOf('tester')),
		watchlist: always(() => togglePanelOf('watchlist')),
		nextMarket: visit(1),
		previousMarket: visit(-1),
		volume: always(() => update((current) => ({ ...current, volume: !current.volume }))),
		magnet: always(() => update((current) => toggleDrawingOption(current, 'magnet'))),
		drawings: always(() => update((current) => toggleDrawingOption(current, 'hidden'))),
		replayForward: replayOnly(() => replay.step(1)),
		replayBack: replayOnly(() => replay.step(-1)),
		replayPlay: replayOnly(() => replay.toggle()),
		toolTrend: always(() => session.pickTool(SHORTCUT_TOOLS.toolTrend)),
		toolHorizontal: always(() => session.pickTool(SHORTCUT_TOOLS.toolHorizontal)),
		toolHorizontalRay: always(() => session.pickTool(SHORTCUT_TOOLS.toolHorizontalRay)),
		toolVertical: always(() => session.pickTool(SHORTCUT_TOOLS.toolVertical)),
		toolCross: always(() => session.pickTool(SHORTCUT_TOOLS.toolCross)),
		priceReset: always(() => update(resetScale)),
		priceInvert: always(() => update(invertScale)),
		pricePercent: always(() => update((current) => toggleScaleMode(current, 'percent'))),
		priceLog: always(() => update((current) => toggleScaleMode(current, 'log'))),
		help: always(() => dialogs.setHelping(true)),
		helpMod: always(() => dialogs.setHelping(true)),
	}
	useTypeToSearch(dialogs.commandWith)
	useShortcuts((id) => shortcuts[id]())
	return shortcuts
}
