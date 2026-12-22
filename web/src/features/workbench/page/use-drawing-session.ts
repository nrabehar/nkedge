import { useMemo, useState } from 'react'

import type { ControllerEvents, Draft, ToolSpec } from '../chart/drawing-controller'
import type { ChartObject } from '../chart/drawing-primitive'
import type { UserTool } from '../components/drawing-toolbar'
import { compileCached } from '../engine/compile-cache'
import { useDrawings } from '../hooks/use-drawings'
import { findBuiltinTool, toolLabel } from '../library/builtin-tools'
import { findScript } from '../library/script-library'
import { useWorkbenchCopy } from '../locales'
import { workbenchStore } from '../state/workbench-store'
import { addDrawing, drawingsOf, removeDrawing, updateDrawing } from '../state/workbench-state'
import type { Drawing, WorkbenchState } from '../state/workbench-state'

import { mergeDraft, NEW_DRAWING, toAnchorList } from './helpers'
import type { ChartData } from './use-chart-data'

const update = workbenchStore.update

export const useDrawingSession = (state: WorkbenchState, data: ChartData) => {
	const { drawings: drawingCopy } = useWorkbenchCopy()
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

	const { bars, step, scriptSymbol } = data
	const stored = drawingsOf(state, state.instrumentId)
	const shown = useMemo(() => mergeDraft(stored, draft), [stored, draft])
	const drawingReports = useDrawings(shown, state.scripts, bars, step, scriptSymbol)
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
			locks: compiled.analysis.locks,
			seed: findBuiltinTool(tool)?.seed,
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
				anchors: toAnchorList(item.drawing.anchors, item.analysis?.locks ?? {}),
				selected: item.drawing.id === selection,
			}))
		const known = new Map(
			visible
				.filter((item) => item.drawing.id !== NEW_DRAWING)
				.map((item) => [
					item.drawing.id,
					{
						anchors: item.drawing.anchors,
						locks: item.analysis?.locks ?? {},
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
	const drawingTarget = drawingReports.find((item) => item.drawing.id === drawingSettings)

	const patchDrawing = (id: string, change: Partial<Omit<Drawing, 'id'>>) => {
		if (state.instrumentId === undefined) return
		const instrumentId = state.instrumentId
		update((current) => updateDrawing(current, instrumentId, id, change))
	}

	const pickTool = (id: string | undefined) => {
		setTool(id)
		setSelection(undefined)
	}

	return {
		tool,
		setTool,
		selection,
		setSelection,
		setDrawingSettings,
		stored,
		drawingReports,
		toolSpec,
		userTools,
		objects,
		tracked,
		events,
		selectedReport,
		drawingTarget,
		patchDrawing,
		pickTool,
	}
}

export type DrawingSession = ReturnType<typeof useDrawingSession>
