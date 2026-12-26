import { useEffect, useId, useRef } from 'react'
import type { RefObject } from 'react'

import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { cursorSync, useSharedCursor } from '../../state/cursor-sync'

export const useCursorSync = (layer: RefObject<WorkbenchLayer | null>, syncCursor: boolean) => {
	const cursorId = useId()
	const shared = useSharedCursor()
	const syncing = useRef(syncCursor)

	useEffect(() => {
		syncing.current = syncCursor
	}, [syncCursor])

	useEffect(() => {
		layer.current?.onHover((time) => {
			if (syncing.current) cursorSync.set(cursorId, time)
		})
	}, [layer, cursorId])

	useEffect(() => {
		if (!syncCursor || shared.source === cursorId) return
		layer.current?.setSyncCrosshair(shared.time)
	}, [layer, syncCursor, shared, cursorId])
}
