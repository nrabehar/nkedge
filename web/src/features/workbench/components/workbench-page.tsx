import type { Value } from '@nkedge/script'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'

import { TooltipProvider } from '@ui/tooltip'

import type { Instrument } from '../api/chart-api'
import type { ControllerEvents, Draft, ToolSpec } from '../chart/drawing-controller'
import type { ChartObject } from '../chart/drawing-primitive'
import { scriptChoices } from '../engine/alert-choices'
import { compileCached } from '../engine/compile-cache'
import { priceDigits } from '../engine/format'
import { secondsOf } from '../engine/resolutions'
import { reshape } from '../engine/synthetic-bars'
import { SHORTCUT_TOOLS } from '../engine/shortcuts'
import type { ShortcutId } from '../engine/shortcuts'
import { useBars } from '../hooks/use-bars'
import { useDrawings } from '../hooks/use-drawings'
import { useFrames } from '../hooks/use-frames'
import { useCompare } from '../hooks/use-compare'
import { useReplay } from '../hooks/use-replay'
import { useShortcuts } from '../hooks/use-shortcuts'
import { useIndicatorInputs, useRequiredFrames } from '../hooks/use-indicator-inputs'
import { useInstrument, useInstrumentSearch } from '../hooks/use-instruments'
import { BUILTIN_SCRIPTS } from '../library/builtin-scripts'
import { toolLabel } from '../library/builtin-tools'
import {
	findScript,
	NEW_SCRIPT_SOURCE,
	NEW_TOOL_SOURCE,
	retitle,
	titleOf,
} from '../library/script-library'
import type { ScriptEntry } from '../library/script-library'
import { useWorkbenchCopy } from '../locales'
import type { AlertRule } from '../state/alert-schema'
import {
	clearAlertLog,
	removeAlert,
	restartAlert,
	saveAlert,
	setAlertOptions,
	updateAlert,
} from '../state/alert-state'
import { addCompare, removeCompare } from '../state/compare-state'
import { applyTemplate, removeTemplate, saveTemplate } from '../state/template-state'
import {
	toggleFavorite,
	invertScale,
	resetScale,
	toggleDrawingOption,
	togglePanel,
	toggleScaleMode,
} from '../state/toggles'
import type { PanelName } from '../state/toggles'
import { useWorkbench, workbenchStore } from '../state/workbench-store'
import {
	addDrawing,
	addIndicator,
	clearDrawings,
	cloneDrawing,
	deleteScript,
	drawingsOf,
	removeDrawing,
	updateDrawing,
	removeIndicator,
	saveScript,
	toggleWatch,
	updateIndicator,
} from '../state/workbench-state'
import type {
	Anchors,
	Drawing,
	UserScript,
	WatchItem,
	WorkbenchState,
} from '../state/workbench-state'

import { AlertDialog } from './alert-dialog'
import { AlertMonitor } from './alert-monitor'
import { AlertsPanel } from './alerts-panel'
import { ChartView } from './chart-view'
import { ReplayBar } from './replay-bar'
import { DrawingSelectionBar } from './drawing-selection-bar'
import { DrawingToolbar, ZOOM_TOOL } from './drawing-toolbar'
import { FavoritesBar } from './favorites-bar'
import type { UserTool } from './drawing-toolbar'
import { IndicatorSettingsDialog } from './indicator-settings-dialog'
import { IndicatorsDialog } from './indicators-dialog'
import { StrategyTester } from './strategy-tester'
import { ShortcutsDialog } from './shortcuts-dialog'
import { TemplatesMenu } from './templates-menu'
import { SymbolSearchDialog } from './symbol-search-dialog'
import { TopToolbar } from './top-toolbar'
import { WatchlistPanel } from './watchlist-panel'

const ScriptPanel = lazy(() =>
	import('./script-panel').then((module) => ({ default: module.ScriptPanel })),
)

const update = workbenchStore.update

const always = (action: () => void) => () => {
	action()
	return true
}

const togglePanelOf = (name: PanelName) => update((current) => togglePanel(current, name))

const addScript = (current: WorkbenchState, scriptId: string): WorkbenchState => {
	const next = addIndicator(current, scriptId, crypto.randomUUID())
	const entry = findScript(current.scripts, scriptId)
	return entry && compileCached(entry.source).strategy
		? { ...next, panels: { ...next.panels, tester: true } }
		: next
}

const scalarParams = (params: Readonly<Record<string, Value>>) =>
	Object.fromEntries(
		Object.entries(params).filter(
			(entry): entry is [string, number | boolean | string] =>
				typeof entry[1] === 'number' ||
				typeof entry[1] === 'boolean' ||
				typeof entry[1] === 'string',
		),
	)

const toWatchItem = (instrument: Instrument): WatchItem => ({
	id: instrument.id,
	symbol: instrument.symbol,
	name: instrument.name,
})

const NEW_DRAWING = 'draft'

const mergeDraft = (stored: readonly Drawing[], draft: Draft | undefined): readonly Drawing[] => {
	if (!draft) return stored
	if (draft.id === NEW_DRAWING) {
		return [
			...stored,
			{
				id: NEW_DRAWING,
				scriptId: draft.scriptId,
				anchors: draft.anchors,
				params: {},
				visible: true,
				locked: false,
			},
		]
	}
	return stored.map((item) => (item.id === draft.id ? { ...item, anchors: draft.anchors } : item))
}

const toAnchorList = (anchors: Anchors) =>
	Object.entries(anchors).map(([name, [time, price]]) => ({ name, time: time / 1000, price }))

export const WorkbenchPage = () => {
	const state = useWorkbench()
	const {
		editor: editorCopy,
		drawings: drawingCopy,
		symbolSearch: symbolSearchCopy,
	} = useWorkbenchCopy()
	const [tool, setTool] = useState<string>()
	const [selection, setSelection] = useState<string>()
	const [draft, setDraft] = useState<Draft>()
	const [drawingSettings, setDrawingSettings] = useState<string>()
	const [scope, setScope] = useState(state.instrumentId)
	if (scope !== state.instrumentId) {
		setScope(state.instrumentId)
		setTool(undefined)
		setSelection(undefined)
		setDraft(undefined)
		setDrawingSettings(undefined)
	}
	const [searching, setSearching] = useState(false)
	const [helping, setHelping] = useState(false)
	const [comparing, setComparing] = useState(false)
	const [adding, setAdding] = useState(false)
	const [settingsFor, setSettingsFor] = useState<string>()
	const [alertForm, setAlertForm] = useState<{ editing: AlertRule | undefined }>()

	const instrument = useInstrument(state.instrumentId)
	const fallback = useInstrumentSearch('')
	const {
		bars: loadedBars,
		status,
		loadingOlder,
		loadOlder,
		reload,
	} = useBars({
		instrument: state.instrumentId,
		resolution: state.resolution,
		price: state.price,
	})
	const replay = useReplay(loadedBars)
	const step = secondsOf(state.resolution)
	const bars = useMemo(
		() => reshape(replay.view, state.chartType, step),
		[replay.view, state.chartType, step],
	)
	const compareLines = useCompare(state.compare, bars, state.resolution, state.price)
	const [focus, setFocus] = useState<{ time: number; nonce: number }>()
	const symbol = instrument.data?.symbol
	const frameCodes = useRequiredFrames(state.indicators, state.scripts, step)
	const frames = useFrames(state.instrumentId, state.price, frameCodes)
	const { inputs, reports } = useIndicatorInputs(
		state.indicators,
		state.scripts,
		bars,
		step,
		symbol ?? 'SYMBOL',
		frames,
	)

	const stored = drawingsOf(state, state.instrumentId)
	const shown = useMemo(() => mergeDraft(stored, draft), [stored, draft])
	const drawingReports = useDrawings(shown, state.scripts, bars, step, symbol ?? 'SYMBOL')
	const hidden = state.drawingOptions.hidden
	const lockAll = state.drawingOptions.locked

	const toolSpec = useMemo((): (ToolSpec & { name: string }) | undefined => {
		if (tool === undefined) return undefined
		const entry = findScript(state.scripts, tool)
		if (!entry) return undefined
		const compiled = compileCached(entry.source)
		if (!compiled.runnable || !compiled.tool) return undefined
		return {
			scriptId: tool,
			anchors: compiled.analysis.anchors,
			name: toolLabel(drawingCopy.tools, tool, compiled.analysis.script.title),
		}
	}, [tool, state.scripts, drawingCopy])

	const userTools = useMemo(
		(): UserTool[] =>
			state.scripts.flatMap((script) => {
				const compiled = compileCached(script.source)
				return compiled.runnable && compiled.tool
					? [{ id: script.id, name: compiled.analysis.script.title || script.name }]
					: []
			}),
		[state.scripts],
	)

	const { objects, tracked } = useMemo(() => {
		const visible = hidden ? [] : drawingReports.filter((item) => item.drawing.visible)
		const drawn: ChartObject[] = visible
			.filter((item) => item.status === 'ok')
			.map((item) => ({
				id: item.drawing.id,
				models: item.models,
				anchors: toAnchorList(item.drawing.anchors),
				selected: item.drawing.id === selection,
			}))
		const known = new Map(
			visible
				.filter((item) => item.drawing.id !== NEW_DRAWING)
				.map((item) => [
					item.drawing.id,
					{
						anchors: item.drawing.anchors,
						locked: item.drawing.locked || lockAll,
					},
				]),
		)
		return { objects: drawn, tracked: known }
	}, [drawingReports, hidden, lockAll, selection])

	const events = useMemo(
		(): ControllerEvents => ({
			draft: setDraft,
			create: (scriptId, anchors) => {
				const instrumentId = workbenchStore.get().instrumentId
				if (instrumentId === undefined) return
				const id = crypto.randomUUID()
				update((current) =>
					addDrawing(current, instrumentId, {
						id,
						scriptId,
						anchors,
						params: {},
						visible: true,
						locked: false,
					}),
				)
				setSelection(id)
			},
			change: (id, anchors) => {
				const instrumentId = workbenchStore.get().instrumentId
				if (instrumentId !== undefined) {
					update((current) => updateDrawing(current, instrumentId, id, { anchors }))
				}
			},
			select: setSelection,
			open: setDrawingSettings,
			remove: (id) => {
				const instrumentId = workbenchStore.get().instrumentId
				if (instrumentId === undefined) return
				update((current) => removeDrawing(current, instrumentId, id))
				setSelection(undefined)
			},
			finish: () => setTool(undefined),
			zoomed: () =>
				update((current) => ({
					...current,
					scaleOptions: { ...current.scaleOptions, auto: false },
				})),
		}),
		[],
	)

	const selectedReport = drawingReports.find((item) => item.drawing.id === selection)

	const patchDrawing = (id: string, change: Partial<Omit<Drawing, 'id'>>) => {
		if (state.instrumentId === undefined) return
		const instrumentId = state.instrumentId
		update((current) => updateDrawing(current, instrumentId, id, change))
	}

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
	const strategies = useMemo(() => reports.filter((report) => report.strategy), [reports])
	const drawingTarget = drawingReports.find((item) => item.drawing.id === drawingSettings)
	const watched = new Set(state.watchlist.map((item) => item.id))

	const markers = useMemo(
		() =>
			state.alerts.flatMap((rule) =>
				rule.enabled &&
				rule.instrumentId === state.instrumentId &&
				rule.condition.kind === 'price'
					? [{ price: rule.condition.level, title: rule.name }]
					: [],
			),
		[state.alerts, state.instrumentId],
	)

	const alertContext = useMemo(() => {
		const editingRule = alertForm?.editing
		if (editingRule) {
			return {
				instrumentId: editingRule.instrumentId,
				symbol: editingRule.symbol,
				resolution: editingRule.resolution,
				price: editingRule.price,
			}
		}
		return state.instrumentId !== undefined && symbol !== undefined
			? {
					instrumentId: state.instrumentId,
					symbol,
					resolution: state.resolution,
					price: state.price,
				}
			: undefined
	}, [alertForm, state.instrumentId, state.resolution, state.price, symbol])
	const alertChoices = useMemo(() => {
		const existing = alertForm?.editing?.condition
		return scriptChoices(
			state.indicators,
			state.scripts,
			existing?.kind === 'script' ? existing : undefined,
		)
	}, [alertForm, state.indicators, state.scripts])

	const replayOnly = (action: () => void) => () => {
		if (!replay.state.active) return false
		action()
		return true
	}
	const pickTool = (id: string | undefined) => {
		setTool(id)
		setSelection(undefined)
	}
	const shortcuts: Record<ShortcutId, () => boolean> = {
		undo: always(workbenchStore.undo),
		redo: always(workbenchStore.redo),
		redoShift: always(workbenchStore.redo),
		search: always(() => setSearching(true)),
		indicators: always(() => setAdding(true)),
		alert: always(() => setAlertForm({ editing: undefined })),
		replay: always(() => (replay.state.active ? replay.stop() : replay.start())),
		editor: always(() => togglePanelOf('editor')),
		tester: always(() => togglePanelOf('tester')),
		watchlist: always(() => togglePanelOf('watchlist')),
		volume: always(() => update((current) => ({ ...current, volume: !current.volume }))),
		magnet: always(() => update((current) => toggleDrawingOption(current, 'magnet'))),
		drawings: always(() => update((current) => toggleDrawingOption(current, 'hidden'))),
		replayForward: replayOnly(() => replay.step(1)),
		replayBack: replayOnly(() => replay.step(-1)),
		replayPlay: replayOnly(() => replay.toggle()),
		toolTrend: always(() => pickTool(SHORTCUT_TOOLS.toolTrend)),
		toolHorizontal: always(() => pickTool(SHORTCUT_TOOLS.toolHorizontal)),
		toolHorizontalRay: always(() => pickTool(SHORTCUT_TOOLS.toolHorizontalRay)),
		toolVertical: always(() => pickTool(SHORTCUT_TOOLS.toolVertical)),
		toolCross: always(() => pickTool(SHORTCUT_TOOLS.toolCross)),
		priceReset: always(() => update(resetScale)),
		priceInvert: always(() => update(invertScale)),
		pricePercent: always(() => update((current) => toggleScaleMode(current, 'percent'))),
		priceLog: always(() => update((current) => toggleScaleMode(current, 'log'))),
		help: always(() => setHelping(true)),
		helpMod: always(() => setHelping(true)),
	}
	useShortcuts((id) => shortcuts[id]())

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
					testerOpen={state.panels.tester}
					alertsOpen={state.panels.alerts}
					replayActive={replay.state.active}
					watchlistOpen={state.panels.watchlist}
					onSearch={() => setSearching(true)}
					onCompare={() => setComparing(true)}
					onUndo={workbenchStore.undo}
					onRedo={workbenchStore.redo}
					onResolution={(resolution) => update((current) => ({ ...current, resolution }))}
					onChartType={(chartType) => update((current) => ({ ...current, chartType }))}
					onPrice={(price) => update((current) => ({ ...current, price }))}
					onVolume={() => update((current) => ({ ...current, volume: !current.volume }))}
					onIndicators={() => setAdding(true)}
					onEditor={() => togglePanelOf('editor')}
					onTester={() => togglePanelOf('tester')}
					onReplay={() => (replay.state.active ? replay.stop() : replay.start())}
					onAlerts={() => togglePanelOf('alerts')}
					onWatchlist={() => togglePanelOf('watchlist')}
					onShortcuts={() => setHelping(true)}
					templates={
						<TemplatesMenu
							templates={state.templates}
							onSave={(name) =>
								update((current) =>
									saveTemplate(current, name, crypto.randomUUID()),
								)
							}
							onApply={(id) =>
								update((current) =>
									applyTemplate(
										current,
										id,
										(scriptId) =>
											findScript(current.scripts, scriptId) !== undefined,
										() => crypto.randomUUID(),
									),
								)
							}
							onRemove={(id) => update((current) => removeTemplate(current, id))}
						/>
					}
				/>
				<div className="flex min-h-0 flex-1">
					<DrawingToolbar
						activeTool={tool}
						userTools={userTools}
						cursor={state.cursor}
						magnet={state.drawingOptions.magnet}
						hidden={hidden}
						stay={state.drawingOptions.stay}
						locked={state.drawingOptions.locked}
						favoritesShown={state.drawingOptions.favorites}
						favorites={state.favorites}
						hasDrawings={stored.length > 0}
						onTool={pickTool}
						onCursor={(cursor) => update((current) => ({ ...current, cursor }))}
						onMagnet={() => update((current) => toggleDrawingOption(current, 'magnet'))}
						onHidden={() => update((current) => toggleDrawingOption(current, 'hidden'))}
						onStay={() => update((current) => toggleDrawingOption(current, 'stay'))}
						onLocked={() => update((current) => toggleDrawingOption(current, 'locked'))}
						onFavoritesBar={() =>
							update((current) => toggleDrawingOption(current, 'favorites'))
						}
						onFavorite={(id) => update((current) => toggleFavorite(current, id))}
						onClear={() => {
							const instrumentId = state.instrumentId
							if (
								instrumentId !== undefined &&
								window.confirm(drawingCopy.confirmClear)
							) {
								update((current) => clearDrawings(current, instrumentId))
								setSelection(undefined)
							}
						}}
					/>
					<div className="flex min-w-0 flex-1 flex-col">
						<ChartView
							bars={bars}
							compare={compareLines}
							onRemoveCompare={(id) =>
								update((current) => removeCompare(current, id))
							}
							step={step}
							drawing={{
								objects,
								tracked,
								tool: toolSpec,
								toolName: toolSpec?.name,
								magnet: state.drawingOptions.magnet,
								stay: state.drawingOptions.stay,
								zoom: tool === ZOOM_TOOL,
								cursor: state.cursor,
								selected: selection,
								events,
								overlay:
									selectedReport && selectedReport.drawing.id !== NEW_DRAWING ? (
										<DrawingSelectionBar
											report={selectedReport}
											onParam={(name, value) => {
												if (
													typeof value === 'object' ||
													value === null ||
													value === undefined
												)
													return
												patchDrawing(selectedReport.drawing.id, {
													params: {
														...selectedReport.drawing.params,
														[name]: value,
													},
												})
											}}
											onSettings={() =>
												setDrawingSettings(selectedReport.drawing.id)
											}
											onLock={() =>
												patchDrawing(selectedReport.drawing.id, {
													locked: !selectedReport.drawing.locked,
												})
											}
											onVisibility={() =>
												patchDrawing(selectedReport.drawing.id, {
													visible: !selectedReport.drawing.visible,
												})
											}
											onClone={() => {
												const instrumentId = state.instrumentId
												if (instrumentId === undefined) return
												const id = crypto.randomUUID()
												update((current) =>
													cloneDrawing(
														current,
														instrumentId,
														selectedReport.drawing.id,
														id,
													),
												)
												setSelection(id)
											}}
											onRemove={() =>
												events.remove(selectedReport.drawing.id)
											}
										/>
									) : undefined,
							}}
							favorites={
								state.drawingOptions.favorites ? (
									<FavoritesBar
										favorites={state.favorites}
										activeTool={tool}
										onTool={pickTool}
										onClose={() =>
											update((current) =>
												toggleDrawingOption(current, 'favorites'),
											)
										}
									/>
								) : undefined
							}
							status={status}
							hasInstrument={state.instrumentId !== undefined}
							symbol={symbol}
							resolution={state.resolution}
							digits={priceDigits(bars.at(-1)?.close)}
							chartType={state.chartType}
							volume={state.volume}
							markers={markers}
							scale={state.scale}
							scaleOptions={state.scaleOptions}
							onScale={(scale) => update((current) => ({ ...current, scale }))}
							onScaleOptions={(scaleOptions) =>
								update((current) => ({ ...current, scaleOptions }))
							}
							focus={focus}
							follow={replay.state.active && !replay.selecting}
							onBarClick={(time) => {
								if (replay.selecting) replay.select(time)
							}}
							banner={
								replay.state.active ? (
									<ReplayBar
										state={replay.state}
										selecting={replay.selecting}
										onBack={() => replay.step(-1)}
										onForward={() => replay.step(1)}
										onToggle={replay.toggle}
										onSpeed={replay.speed}
										onExit={replay.stop}
									/>
								) : undefined
							}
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
						{state.panels.tester && (
							<StrategyTester
								strategies={strategies}
								bars={bars}
								step={step}
								ticker={symbol ?? 'SYMBOL'}
								frames={frames}
								onApply={(instanceId, params) =>
									update((current) => {
										const target = current.indicators.find(
											(item) => item.id === instanceId,
										)
										return target
											? updateIndicator(current, instanceId, {
													params: {
														...target.params,
														...scalarParams(params),
													},
												})
											: current
									})
								}
								onFocus={(time) =>
									setFocus((current) => ({
										time,
										nonce: (current?.nonce ?? 0) + 1,
									}))
								}
								onProperties={setSettingsFor}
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
									onSelect={(id) =>
										update((current) => ({ ...current, editing: id }))
									}
									onSave={persistScript}
									onCreate={() => createScript(NEW_SCRIPT_SOURCE)}
									onClone={(entry) =>
										createScript(retitle(entry.source, ' (copy)'))
									}
									onDelete={removeScript}
									onCreateTool={() => createScript(NEW_TOOL_SOURCE)}
									onImport={createScript}
									onAddToChart={(id) => {
										const target = findScript(state.scripts, id)
										if (target && compileCached(target.source).tool) {
											setSelection(undefined)
											setTool(id)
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
					</div>
					{state.panels.alerts && (
						<AlertsPanel
							rules={state.alerts}
							log={state.alertLog}
							options={state.alertOptions}
							scripts={state.scripts}
							onCreate={() => setAlertForm({ editing: undefined })}
							onEdit={(rule) => setAlertForm({ editing: rule })}
							onToggle={(rule) =>
								update((current) =>
									updateAlert(current, rule.id, { enabled: !rule.enabled }),
								)
							}
							onRestart={(rule) =>
								update((current) => restartAlert(current, rule.id))
							}
							onRemove={(rule) => update((current) => removeAlert(current, rule.id))}
							onClearLog={() => update(clearAlertLog)}
							onOptions={(change) =>
								update((current) => setAlertOptions(current, change))
							}
							onClose={() =>
								update((current) => ({
									...current,
									panels: { ...current.panels, alerts: false },
								}))
							}
						/>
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
						/>
					)}
				</div>
				<AlertDialog
					open={alertForm !== undefined}
					editing={alertForm?.editing}
					context={alertContext}
					lastClose={bars.at(-1)?.close}
					choices={alertChoices}
					onSave={(alertDraft) => {
						const editingId = alertForm?.editing?.id
						update((current) =>
							saveAlert(current, alertDraft, editingId, crypto.randomUUID()),
						)
						setAlertForm(undefined)
					}}
					onClose={() => setAlertForm(undefined)}
				/>
				<ShortcutsDialog open={helping} onClose={() => setHelping(false)} />
				<AlertMonitor
					rules={state.alerts}
					scripts={state.scripts}
					options={state.alertOptions}
				/>
				<SymbolSearchDialog
					open={searching}
					onOpenChange={setSearching}
					watched={watched}
					onSelect={selectInstrument}
					onToggleWatch={(item) =>
						update((current) => toggleWatch(current, toWatchItem(item)))
					}
				/>
				<SymbolSearchDialog
					open={comparing}
					onOpenChange={setComparing}
					title={symbolSearchCopy.compareTitle}
					watched={watched}
					onSelect={(item) => update((current) => addCompare(current, toWatchItem(item)))}
					onToggleWatch={(item) =>
						update((current) => toggleWatch(current, toWatchItem(item)))
					}
				/>
				<IndicatorsDialog
					open={adding}
					onOpenChange={setAdding}
					scripts={state.scripts}
					onAdd={(id) => update((current) => addScript(current, id))}
				/>
				<IndicatorSettingsDialog
					report={drawingTarget}
					onClose={() => setDrawingSettings(undefined)}
					onChange={(name, value) => {
						if (
							!drawingTarget ||
							typeof value === 'object' ||
							value === null ||
							value === undefined
						)
							return
						patchDrawing(drawingTarget.drawing.id, {
							params: { ...drawingTarget.drawing.params, [name]: value },
						})
					}}
					onReset={() => {
						if (drawingTarget) patchDrawing(drawingTarget.drawing.id, { params: {} })
					}}
				/>
				<IndicatorSettingsDialog
					report={settings}
					onClose={() => setSettingsFor(undefined)}
					onChange={changeParam}
					onProperties={(change) => {
						if (!settingsFor) return
						update((current) => {
							const target = current.indicators.find(
								(item) => item.id === settingsFor,
							)
							return target
								? updateIndicator(current, settingsFor, {
										properties: { ...target.properties, ...change },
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
			</div>
		</TooltipProvider>
	)
}
