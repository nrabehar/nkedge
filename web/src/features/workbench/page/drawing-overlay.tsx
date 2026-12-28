import { DrawingSelectionBar } from '../components/drawing-selection-bar'
import { workbenchStore } from '../state/workbench-store'
import { cloneDrawing } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { NEW_DRAWING } from './helpers'
import type { DrawingSession } from './use-drawing-session'

const update = workbenchStore.update

type Props = {
	state: WorkbenchState
	session: DrawingSession
	onAlert: ((id: string) => void) | undefined
	onPractise: (() => void) | undefined
	onJournal: (() => void) | undefined
}

export const drawingOverlay = ({ state, session, onAlert, onPractise, onJournal }: Props) => {
	const report = session.selectedReport
	if (!report || report.drawing.id === NEW_DRAWING) return undefined
	const id = report.drawing.id
	return (
		<DrawingSelectionBar
			report={report}
			onParam={(name, value) => {
				if (typeof value === 'object' || value === null || value === undefined) return
				session.patchDrawing(id, { params: { ...report.drawing.params, [name]: value } })
			}}
			onSettings={() => session.setDrawingSettings(id)}
			onLock={() => session.patchDrawing(id, { locked: !report.drawing.locked })}
			onVisibility={() => session.patchDrawing(id, { visible: !report.drawing.visible })}
			onAlert={onAlert && (() => onAlert(id))}
			onPractise={onPractise}
			onJournal={onJournal}
			onClone={() => {
				const instrumentId = state.instrumentId
				if (instrumentId === undefined) return
				const copy = crypto.randomUUID()
				update((current) => cloneDrawing(current, instrumentId, id, copy))
				session.setSelection(copy)
			}}
			onRemove={() => session.events.remove(id)}
		/>
	)
}
