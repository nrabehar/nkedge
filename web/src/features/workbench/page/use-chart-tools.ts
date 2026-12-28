import { useMemo } from 'react'

import type { ChartTools } from '../components/chart-view/chart-tools'
import { newsKnownAt } from '../engine/chart-news'
import { compileCached } from '../engine/compile-cache'
import { drawingPlan, orderKindAt } from '../engine/drawing-plan'
import { priceDigits } from '../engine/format'
import { SHORTCUT_TOOLS } from '../engine/shortcuts'
import { useChartNews } from '../hooks/use-chart-news'
import { findScript } from '../library/script-library'
import { drawingClip } from '../state/drawing-clip'
import { requestTicket } from '../state/ticket-store'
import { addDrawing, cloneDrawing } from '../state/workbench-state'
import type { Anchors, Drawing, WorkbenchState } from '../state/workbench-state'
import { workbenchStore } from '../state/workbench-store'

import type { ChartData } from './use-chart-data'
import type { DrawingSession } from './use-drawing-session'
import type { JournalChart } from './use-journal-chart'

const update = workbenchStore.update

export const useChartTools = (
	state: WorkbenchState,
	data: ChartData,
	session: DrawingSession,
	onSettings: () => void,
	onDrawingAlert: ((id: string) => void) | undefined,
	journal: JournalChart,
): ChartTools => {
	const { replay, bars, step, native } = data
	const { instrumentId } = state
	const replaying = replay.state.active
	const events = useChartNews(instrumentId, bars)
	const now = (bars.at(-1)?.time ?? 0) + step
	const news = useMemo(
		() => (replaying && events ? newsKnownAt(events, now) : events),
		[events, replaying, now],
	)

	const add = (scriptId: string, anchors: Anchors, params: Drawing['params'] = {}) => {
		if (instrumentId === undefined) return
		const id = crypto.randomUUID()
		update((current) =>
			addDrawing(current, instrumentId, {
				id,
				scriptId,
				anchors,
				params,
				visible: true,
				locked: false,
			}),
		)
		session.setSelection(id)
	}
	const last = bars.at(-1)?.close
	const tradable = !replaying && (state.currency === undefined || state.currency === native)
	const find = (id: string) => session.stored.find((item) => item.id === id)

	return {
		news,
		replaying,
		tradable,
		last,
		onOrder: (side, kind, price) => requestTicket(side, { kind, price }),
		onLine: (time, price) => {
			const entry = findScript(state.scripts, SHORTCUT_TOOLS.toolHorizontal)
			const compiled = entry && compileCached(entry.source)
			if (!entry || !compiled?.runnable) return
			add(
				entry.id,
				Object.fromEntries(
					compiled.analysis.anchors.map((name) => [name, [time * 1000, price]]),
				),
			)
		},
		onJournal: journal.addAt,
		drawingJournal: (id) => {
			const plan = journal.planOf(id)
			return plan && (() => journal.setAdding(plan))
		},
		drawingPractice: (id) => {
			const report = session.drawingReports.find((item) => item.drawing.id === id)
			const plan = drawingPlan(report?.drawing.anchors, priceDigits(last))
			if (!tradable || !plan || last === undefined) return undefined
			const { side, entry, stop, target } = plan
			return () =>
				requestTicket(
					side,
					{ kind: orderKindAt(side, entry, last), price: entry },
					{ stop, target },
				)
		},
		onReplay: (time) => {
			replay.start()
			replay.select(time)
		},
		onSettings,
		drawing: (id) => {
			const report = session.drawingReports.find((item) => item.drawing.id === id)
			return report && { name: report.name, locked: report.drawing.locked }
		},
		onDrawingSettings: session.setDrawingSettings,
		onDrawingAlert,
		onDrawingLock: (id) => session.patchDrawing(id, { locked: !find(id)?.locked }),
		onDrawingHide: (id) => session.patchDrawing(id, { visible: false }),
		onDrawingCopy: (id) => {
			const found = find(id)
			if (found && instrumentId !== undefined) {
				const { scriptId, anchors, params } = found
				drawingClip.set({ scriptId, anchors, params, instrumentId })
			}
		},
		onDrawingDuplicate: (id) => {
			if (instrumentId === undefined) return
			const copy = crypto.randomUUID()
			update((current) => cloneDrawing(current, instrumentId, id, copy))
			session.setSelection(copy)
		},
		onDrawingPaste: (clip, anchors) => add(clip.scriptId, anchors, clip.params),
	}
}
