import type { Value } from '@nkedge/script'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

import { TooltipProvider } from '@ui/tooltip'

import type { Instrument } from '../api/chart-api'
import { priceDigits } from '../engine/format'
import { secondsOf } from '../engine/resolutions'
import { useBars } from '../hooks/use-bars'
import { useIndicatorInputs } from '../hooks/use-indicator-inputs'
import { useInstrument, useInstrumentSearch } from '../hooks/use-instruments'
import { BUILTIN_SCRIPTS } from '../library/builtin-scripts'
import { findScript, NEW_SCRIPT_SOURCE, retitle, titleOf } from '../library/script-library'
import type { ScriptEntry } from '../library/script-library'
import { useWorkbenchCopy } from '../locales'
import { useWorkbench, workbenchStore } from '../state/workbench-store'
import {
	addIndicator,
	deleteScript,
	removeIndicator,
	saveScript,
	toggleWatch,
	updateIndicator,
} from '../state/workbench-state'
import type { UserScript, WatchItem } from '../state/workbench-state'

import { ChartView } from './chart-view'
import { IndicatorSettingsDialog } from './indicator-settings-dialog'
import { IndicatorsDialog } from './indicators-dialog'
import { SymbolSearchDialog } from './symbol-search-dialog'
import { TopToolbar } from './top-toolbar'
import { WatchlistPanel } from './watchlist-panel'

const ScriptPanel = lazy(() =>
	import('./script-panel').then((module) => ({ default: module.ScriptPanel })),
)

const update = workbenchStore.update

const toWatchItem = (instrument: Instrument): WatchItem => ({
	id: instrument.id,
	symbol: instrument.symbol,
	name: instrument.name,
})

export const WorkbenchPage = () => {
	const state = useWorkbench()
	const { editor: editorCopy } = useWorkbenchCopy()
	const [searching, setSearching] = useState(false)
	const [adding, setAdding] = useState(false)
	const [settingsFor, setSettingsFor] = useState<string>()

	const instrument = useInstrument(state.instrumentId)
	const fallback = useInstrumentSearch('')
	const { bars, status, loadingOlder, loadOlder, reload } = useBars({
		instrument: state.instrumentId,
		resolution: state.resolution,
		price: state.price,
	})
	const symbol = instrument.data?.symbol
	const { inputs, reports } = useIndicatorInputs(
		state.indicators,
		state.scripts,
		bars,
		secondsOf(state.resolution),
		symbol ?? 'SYMBOL',
	)

	const firstAvailable = state.watchlist[0]?.id ?? fallback.data?.[0]?.id
	useEffect(() => {
		if (state.instrumentId === undefined && firstAvailable !== undefined) {
			update((current) => ({ ...current, instrumentId: firstAvailable }))
		}
	}, [state.instrumentId, firstAvailable])

	const editing: ScriptEntry | undefined =
		findScript(state.scripts, state.editing ?? state.scripts[0]?.id ?? '') ??
		findScript(state.scripts, BUILTIN_SCRIPTS[0]?.id ?? '')

	const selectInstrument = useCallback(
		(item: Instrument) => update((current) => ({ ...current, instrumentId: item.id })),
		[],
	)

	const persistScript = useCallback(
		(script: UserScript) => update((current) => saveScript(current, script)),
		[],
	)

	const createScript = useCallback((source: string) => {
		const id = crypto.randomUUID()
		const name = titleOf(source) ?? 'Untitled'
		update((current) => ({ ...saveScript(current, { id, name, source }), editing: id }))
	}, [])

	const removeScript = useCallback(
		(id: string) => {
			const target = state.scripts.find((script) => script.id === id)
			if (target && window.confirm(editorCopy.confirmDelete(target.name))) {
				update((current) => deleteScript(current, id))
			}
		},
		[state.scripts, editorCopy],
	)

	const settings = reports.find((report) => report.instanceId === settingsFor)
	const watched = new Set(state.watchlist.map((item) => item.id))

	const changeParam = (name: string, value: Value) => {
		if (!settingsFor || typeof value === 'object' || value === null || value === undefined)
			return
		update((current) => {
			const target = current.indicators.find((item) => item.id === settingsFor)
			return target
				? updateIndicator(current, settingsFor, {
						params: { ...target.params, [name]: value },
					})
				: current
		})
	}

	return (
		<TooltipProvider>
			<div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
				<TopToolbar
					symbol={symbol}
					resolution={state.resolution}
					chartType={state.chartType}
					price={state.price}
					volume={state.volume}
					editorOpen={state.panels.editor}
					watchlistOpen={state.panels.watchlist}
					onSearch={() => setSearching(true)}
					onResolution={(resolution) => update((current) => ({ ...current, resolution }))}
					onChartType={(chartType) => update((current) => ({ ...current, chartType }))}
					onPrice={(price) => update((current) => ({ ...current, price }))}
					onVolume={() => update((current) => ({ ...current, volume: !current.volume }))}
					onIndicators={() => setAdding(true)}
					onEditor={() =>
						update((current) => ({
							...current,
							panels: { ...current.panels, editor: !current.panels.editor },
						}))
					}
					onWatchlist={() =>
						update((current) => ({
							...current,
							panels: { ...current.panels, watchlist: !current.panels.watchlist },
						}))
					}
				/>
				<div className="flex min-h-0 flex-1">
					<div className="flex min-w-0 flex-1 flex-col">
						<ChartView
							bars={bars}
							status={status}
							hasInstrument={state.instrumentId !== undefined}
							symbol={symbol}
							resolution={state.resolution}
							digits={priceDigits(bars.at(-1)?.close)}
							chartType={state.chartType}
							volume={state.volume}
							inputs={inputs}
							reports={reports}
							loadingOlder={loadingOlder}
							onNeedOlder={loadOlder}
							onRetry={reload}
							onToggle={(id) =>
								update((current) => {
									const target = current.indicators.find((item) => item.id === id)
									return target
										? updateIndicator(current, id, { visible: !target.visible })
										: current
								})
							}
							onSettings={setSettingsFor}
							onRemove={(id) => update((current) => removeIndicator(current, id))}
						/>
						{state.panels.editor && editing && (
							<Suspense fallback={<div className="h-80 shrink-0 border-t" />}>
								<ScriptPanel
									key={editing.id}
									entry={editing}
									scripts={state.scripts}
									onSelect={(id) =>
										update((current) => ({ ...current, editing: id }))
									}
									onSave={persistScript}
									onCreate={() => createScript(NEW_SCRIPT_SOURCE)}
									onClone={(entry) =>
										createScript(retitle(entry.source, ' (copy)'))
									}
									onDelete={removeScript}
									onAddToChart={(id) =>
										update((current) =>
											addIndicator(current, id, crypto.randomUUID()),
										)
									}
									onClose={() =>
										update((current) => ({
											...current,
											panels: { ...current.panels, editor: false },
										}))
									}
								/>
							</Suspense>
						)}
					</div>
					{state.panels.watchlist && (
						<WatchlistPanel
							items={state.watchlist}
							activeId={state.instrumentId}
							price={state.price}
							onSelect={(item) =>
								update((current) => ({ ...current, instrumentId: item.id }))
							}
							onRemove={(item) => update((current) => toggleWatch(current, item))}
						/>
					)}
				</div>
				<SymbolSearchDialog
					open={searching}
					onOpenChange={setSearching}
					watched={watched}
					onSelect={selectInstrument}
					onToggleWatch={(item) =>
						update((current) => toggleWatch(current, toWatchItem(item)))
					}
				/>
				<IndicatorsDialog
					open={adding}
					onOpenChange={setAdding}
					scripts={state.scripts}
					onAdd={(id) =>
						update((current) => addIndicator(current, id, crypto.randomUUID()))
					}
				/>
				<IndicatorSettingsDialog
					report={settings}
					onClose={() => setSettingsFor(undefined)}
					onChange={changeParam}
					onReset={() => {
						if (settingsFor) {
							update((current) =>
								updateIndicator(current, settingsFor, { params: {} }),
							)
						}
					}}
				/>
			</div>
		</TooltipProvider>
	)
}
