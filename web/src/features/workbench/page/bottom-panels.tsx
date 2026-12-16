import { lazy, Suspense } from 'react'

import { StrategyTester } from '../components/strategy-tester'
import { compileCached } from '../engine/compile-cache'
import { findScript, NEW_SCRIPT_SOURCE, NEW_TOOL_SOURCE, retitle } from '../library/script-library'
import { workbenchStore } from '../state/workbench-store'
import { updateIndicator } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { addScript, scalarParams } from './helpers'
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
}

export const BottomPanels = ({ state, data, session, scripts, indicatorSettings }: Props) => {
	const { editing } = scripts
	return (
		<>
			{state.panels.tester && (
				<StrategyTester
					strategies={data.strategies}
					bars={data.bars}
					step={data.step}
					ticker={data.symbol ?? 'SYMBOL'}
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
