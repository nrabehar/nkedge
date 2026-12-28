import { useMemo, useState } from 'react'

import { useCanJournal, useChartPositions, usePracticeSync, useUpdateTrade } from '#/journal'
import type { TradeStart } from '#/journal'

import type { JournalBook } from '../components/chart-view/journal-lines'
import { drawingPlan } from '../engine/drawing-plan'
import { priceDigits } from '../engine/format'
import { practiceJournal } from '../engine/practice-journal'
import { useChartSettings } from '../state/chart-settings-store'
import type { WorkbenchState } from '../state/workbench-state'

import type { ChartData } from './use-chart-data'
import type { DrawingSession } from './use-drawing-session'

export const useJournalChart = (
	state: WorkbenchState,
	data: ChartData,
	session: DrawingSession,
) => {
	const { journalLines, journalPractice } = useChartSettings().trading
	const allowed = useCanJournal()
	const [adding, setAdding] = useState<TradeStart>()
	const [viewing, setViewing] = useState<string>()
	const { mutate } = useUpdateTrade()
	const positions = useChartPositions(state.instrumentId)
	const { settings, positions: held, history } = state.paper
	const practice = useMemo(
		() =>
			journalPractice ? practiceJournal({ settings, positions: held, history }) : undefined,
		[journalPractice, settings, held, history],
	)
	usePracticeSync(practice)

	const { native, replay, bars } = data
	const live =
		allowed &&
		!replay.state.active &&
		(state.currency === undefined || state.currency === native)
	const { instrumentId } = state

	const book = useMemo(
		(): JournalBook | undefined =>
			live && journalLines && positions.length > 0
				? {
						positions,
						onOpen: setViewing,
						onMove: (id, kind, value) => mutate({ id, patch: { [kind]: value } }),
					}
				: undefined,
		[live, journalLines, positions, mutate],
	)

	const planOf = (id: string): TradeStart | undefined => {
		const report = session.drawingReports.find((item) => item.drawing.id === id)
		const plan = drawingPlan(report?.drawing.anchors, priceDigits(bars.at(-1)?.close))
		if (!live || !plan) return undefined
		return {
			...plan,
			instrumentId,
			side: plan.side === 'buy' ? 'long' : 'short',
			source: 'chart',
		}
	}

	return {
		book,
		adding,
		viewing,
		setAdding,
		setViewing,
		addAt: live
			? (entry: number) => setAdding({ instrumentId, entry, source: 'chart' })
			: undefined,
		planOf,
	}
}

export type JournalChart = ReturnType<typeof useJournalChart>
