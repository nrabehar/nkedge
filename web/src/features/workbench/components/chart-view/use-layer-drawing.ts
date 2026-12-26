import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import type { ZoomBox } from '../../chart/drawing-controller'
import type { WorkbenchLayer } from '../../chart/workbench-layer'

import type { DrawingLayerProps } from './drawing-layer-props'
import { useLatest } from './use-latest'

export const useLayerDrawing = (
	layer: RefObject<WorkbenchLayer | null>,
	drawing: DrawingLayerProps,
): ZoomBox | undefined => {
	const { events, objects, tracked, tool, magnet, snapIndicators, stay, zoom, cursor, selected } =
		drawing
	const [zoomBox, setZoomBox] = useState<ZoomBox>()
	const latestEvents = useLatest(events)

	useEffect(() => {
		layer.current?.onDrawing({
			draft: (draft) => latestEvents.current.draft(draft),
			create: (scriptId, anchors) => latestEvents.current.create(scriptId, anchors),
			change: (id, anchors) => latestEvents.current.change(id, anchors),
			select: (id) => latestEvents.current.select(id),
			open: (id) => latestEvents.current.open(id),
			remove: (id) => latestEvents.current.remove(id),
			finish: () => latestEvents.current.finish(),
			zoomed: () => latestEvents.current.zoomed(),
		})
	}, [layer, latestEvents])

	useEffect(() => {
		layer.current?.setObjects(objects, tracked)
	}, [layer, objects, tracked])

	useEffect(() => {
		layer.current?.setTool(tool)
	}, [layer, tool])

	useEffect(() => {
		layer.current?.setMagnet(magnet)
	}, [layer, magnet])

	useEffect(() => {
		layer.current?.setSnapIndicators(snapIndicators)
	}, [layer, snapIndicators])

	useEffect(() => {
		layer.current?.setStay(stay)
	}, [layer, stay])

	useEffect(() => {
		layer.current?.setZoom(zoom)
	}, [layer, zoom])

	useEffect(() => {
		layer.current?.setCursor(cursor)
	}, [layer, cursor])

	useEffect(() => {
		layer.current?.onZoomBox(setZoomBox)
	}, [layer])

	useEffect(() => {
		layer.current?.setSelected(selected)
	}, [layer, selected])

	return zoomBox
}
