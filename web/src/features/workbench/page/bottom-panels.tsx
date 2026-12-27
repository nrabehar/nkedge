import { lazy, Suspense } from 'react'

import { PaperPanel } from '../components/paper-panel'
import { StrategyTester } from '../components/strategy-tester'
import { compileCached } from '../engine/compile-cache'
import { findScript, NEW_SCRIPT_SOURCE, NEW_TOOL_SOURCE, retitle } from '../library/script-library'
import { workbenchCopy } from '../copy'
import { forgetTicket } from '../state/ticket-store'
import { workbenchStore } from '../state/workbench-store'
import { updateIndicator } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { addScript, scalarParams } from './helpers'
import type { PaperActions } from './use-paper-actions'
import type { ChartData } from './use-chart-data'
import type { DrawingSession } from './use-drawing-session'
import type { IndicatorSettings } from './use-indicator-settings'
import type { ScriptActions } from './use-script-actions'

const ScriptPanel = lazy(() =>
	import('../components/script-panel').then((module) => ({ default: module.ScriptPanel })),
)

const update = workbenchStore.update

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	scripts: ScriptActions
	indicatorSettings: IndicatorSettings
	paper: PaperActions
	onAddStrategy: () => void
}

export const BottomPanels = ({
	state,
	data,
	session,
	scripts,
	indicatorSettings,
	paper,
	onAddStrategy,
}: Props) => {
	const { editing } = scripts
	return (
		<>
			{state.panels.paper && (
				<PaperPanel
					account={paper.account}
					prices={paper.prices}
					note={paper.replaying ? workbenchCopy.replay.note : undefined}
					symbol={data.symbol}
					last={paper.prices.get(state.instrumentId ?? '') ?? data.bars.at(-1)?.close}
					rejection={paper.rejection}
					onSubmit={paper.submit}
					onClosePosition={paper.closePosition}
					onCancelOrder={paper.cancelOrder}
					onConfigure={paper.configure}
					onReset={paper.reset}
					onClose={() => {
						forgetTicket()
						update((current) => ({
							...current,
							panels: { ...current.panels, paper: false },
						}))
					}}
				/>
			)}
			{state.panels.tester && (
				<StrategyTester
					strategies={data.strategies}
					bars={data.bars}
					step={data.step}
					symbol={data.scriptSymbol}
					frames={data.frames}
					onApply={(instanceId, params) =>
						update((current) => {
							const target = current.indicators.find((item) => item.id === instanceId)
							return target
								? updateIndicator(current, instanceId, {
										params: { ...target.params, ...scalarParams(params) },
									})
								: current
						})
					}
					onFocus={(time) =>
						data.setFocus((current) => ({ time, nonce: (current?.nonce ?? 0) + 1 }))
					}
					onProperties={indicatorSettings.setSettingsFor}
					onAdd={onAddStrategy}
					onClose={() =>
						update((current) => ({
							...current,
							panels: { ...current.panels, tester: false },
						}))
					}
				/>
			)}
			{state.panels.editor && editing && (
				<Suspense fallback={<div className="h-80 shrink-0 border-t" />}>
					<ScriptPanel
						key={editing.id}
						entry={editing}
						scripts={state.scripts}
						onSelect={(id) => update((current) => ({ ...current, editing: id }))}
						onSave={scripts.persistScript}
						onCreate={() => scripts.createScript(NEW_SCRIPT_SOURCE)}
						onClone={(entry) => scripts.createScript(retitle(entry.source, ' (copy)'))}
						onDelete={scripts.removeScript}
						onCreateTool={() => scripts.createScript(NEW_TOOL_SOURCE)}
						onImport={scripts.createScript}
						onAddToChart={(id) => {
							const target = findScript(state.scripts, id)
							if (target && compileCached(target.source).tool) {
								session.setSelection(undefined)
								session.setTool(id)
							} else {
								update((current) => addScript(current, id))
							}
						}}
						onClose={() =>
							update((current) => ({
								...current,
								panels: { ...current.panels, editor: false },
							}))
						}
					/>
				</Suspense>
			)}
		</>
	)
}
