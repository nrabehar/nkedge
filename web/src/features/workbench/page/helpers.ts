import { constrainAnchors } from '@nkedge/script'
import type { AnchorLock, Value } from '@nkedge/script'

import type { Instrument } from '../api/chart-api'
import type { Draft } from '../chart/drawing-controller'
import type { ChartObject } from '../chart/drawing-primitive'
import { compileCached } from '../engine/compile-cache'
import type { DrawingReport } from '../hooks/use-drawings'
import { findScript } from '../library/script-library'
import { addIndicator } from '../state/workbench-state'
import type { Anchors, Drawing, WatchItem, WorkbenchState } from '../state/workbench-state'

export const NEW_DRAWING = 'draft'

export const always = (action: () => void) => () => {
	action()
	return true
}

export const scalarParams = (params: Readonly<Record<string, Value>>) =>
	Object.fromEntries(
		Object.entries(params).filter(
			(entry): entry is [string, number | boolean | string] =>
				typeof entry[1] === 'number' ||
				typeof entry[1] === 'boolean' ||
				typeof entry[1] === 'string',
		),
	)

export const toWatchItem = (instrument: Instrument): WatchItem => ({
	id: instrument.id,
	symbol: instrument.symbol,
	name: instrument.name,
	type: instrument.type,
})

export const mergeDraft = (
	stored: readonly Drawing[],
	draft: Draft | undefined,
): readonly Drawing[] => {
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

export const toAnchorList = (anchors: Anchors, locks: Readonly<Record<string, AnchorLock>>) =>
	Object.entries(constrainAnchors(anchors, locks)).map(([name, [time, price]]) => ({
		name,
		time: time / 1000,
		price,
		axis: locks[name]?.axis,
	}))

export const drawnObjects = (
	reports: readonly DrawingReport[],
	selection?: string,
): ChartObject[] =>
	reports
		.filter((item) => item.drawing.visible && item.status === 'ok')
		.map((item) => ({
			id: item.drawing.id,
			models: item.models,
			anchors: toAnchorList(item.drawing.anchors, item.analysis?.locks ?? {}),
			selected: item.drawing.id === selection,
		}))

export const addScript = (current: WorkbenchState, scriptId: string): WorkbenchState => {
	const next = addIndicator(current, scriptId, crypto.randomUUID())
	const entry = findScript(current.scripts, scriptId)
	return entry && compileCached(entry.source).strategy
		? { ...next, panels: { ...next.panels, tester: true } }
		: next
}

export const sameShallow = (a: object, b: object): boolean => {
	const left = Object.entries(a)
	const right = new Map(Object.entries(b))
	return (
		left.length === right.size && left.every(([key, value]) => Object.is(value, right.get(key)))
	)
}
