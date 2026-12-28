import { useEffect } from 'react'
import type { RefObject } from 'react'

import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { drawingClip } from '../../state/drawing-clip'

import type { ChartTools } from './chart-tools'
import type { DrawingLayerProps } from './drawing-layer-props'
import { useLatest } from './use-latest'

const EDITABLE =
	'input, textarea, select, [contenteditable="true"], .cm-editor, [role="dialog"], [role="menu"]'
const FAR = 10

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1],
}

export const pasteClip = (
	layer: WorkbenchLayer | null,
	tools: ChartTools,
	instrumentId: string | undefined,
	at?: { time: number; price: number },
): boolean => {
	const clip = drawingClip.get()
	const target = at ?? layer?.cursorSpot()
	if (!clip || !layer || !target) return false
	tools.onDrawingPaste(
		clip,
		layer.anchorsAt(clip.anchors, target, clip.instrumentId !== instrumentId),
	)
	return true
}

export const useDrawingKeys = (
	layer: RefObject<WorkbenchLayer | null>,
	drawing: DrawingLayerProps,
	tools: ChartTools | undefined,
	instrumentId: string | undefined,
): void => {
	const latest = useLatest({ drawing, tools, instrumentId })

	useEffect(() => {
		const nudge = (event: KeyboardEvent): boolean => {
			const { drawing: current, tools: actions } = latest.current
			const arrow = ARROWS[event.key]
			const id = current.selected
			const item = id === undefined ? undefined : current.tracked.get(id)
			if (!arrow || id === undefined || !item || item.locked || actions?.replaying)
				return false
			const size = event.shiftKey ? FAR : 1
			const next = layer.current?.nudged(item, arrow[0] * size, arrow[1] * size)
			if (next) current.events.change(id, next)
			return next !== undefined
		}

		const command = (event: KeyboardEvent): boolean => {
			const { drawing: current, tools: actions, instrumentId: market } = latest.current
			if (!actions || event.shiftKey) return false
			const id = current.selected
			const key = event.key.toLowerCase()
			if (key === 'v') return pasteClip(layer.current, actions, market)
			if (id === undefined) return false
			if (key === 'd') actions.onDrawingDuplicate(id)
			else if (key === 'c' && !window.getSelection()?.toString()) actions.onDrawingCopy(id)
			else return false
			return true
		}

		const listener = (event: KeyboardEvent) => {
			if (!latest.current.tools || event.altKey) return
			if (event.target instanceof Element && event.target.closest(EDITABLE)) return
			const done = event.ctrlKey || event.metaKey ? command(event) : nudge(event)
			if (!done) return
			event.preventDefault()
			event.stopPropagation()
		}
		window.addEventListener('keydown', listener, true)
		return () => window.removeEventListener('keydown', listener, true)
	}, [layer, latest])
}
