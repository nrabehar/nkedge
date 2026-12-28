import { useEffect, useRef } from 'react'

import { splitRule, useAlerts, useUpdateAlert, withRule } from '#/notifications'
import type { IndicatorChoice } from '#/notifications'

import { workbenchCopy } from '../copy'
import { drawingChoice, drawingOfAlert, followsDrawing } from '../engine/drawing-alert'
import type { DrawingScene } from '../engine/drawing-alert'
import type { WorkbenchState } from '../state/workbench-state'

import { NEW_DRAWING } from './helpers'
import type { ChartData } from './use-chart-data'
import type { DrawingSession } from './use-drawing-session'

const SETTLE_MS = 1200

const sceneOf = (state: WorkbenchState, data: ChartData): DrawingScene => ({
	bars: data.replay.view,
	step: data.step,
	logScale: state.scale === 'log',
	price: state.price,
	names: workbenchCopy.alerts.edges,
})

export const canWatchDrawings = (state: WorkbenchState, data: ChartData): boolean =>
	!data.replay.state.active &&
	data.replay.view.length > 1 &&
	(state.currency === undefined || state.currency === data.native)

export const drawingChoices = (
	state: WorkbenchState,
	data: ChartData,
	session: DrawingSession,
): IndicatorChoice[] => {
	if (!canWatchDrawings(state, data)) return []
	const scene = sceneOf(state, data)
	return session.drawingReports.flatMap((report) => {
		if (report.status !== 'ok' || report.drawing.id === NEW_DRAWING) return []
		return drawingChoice(report, scene) ?? []
	})
}

export const useDrawingAlerts = (
	state: WorkbenchState,
	data: ChartData,
	session: DrawingSession,
) => {
	const alerts = useAlerts().data
	const { mutate } = useUpdateAlert({ quiet: true })
	const asked = useRef(new Map<string, string>())
	const latest = useRef({ state, data, session })
	useEffect(() => {
		latest.current = { state, data, session }
	})
	const { stored } = session
	const { instrumentId, scale } = state
	const ready = canWatchDrawings(state, data)

	useEffect(() => {
		if (!ready || !alerts) return undefined
		const moved = alerts.filter((alert) => {
			if (!alert.enabled || alert.instrumentId !== instrumentId) return false
			if (alert.condition.kind !== 'indicator') return false
			const id = drawingOfAlert(alert.condition.scriptId)
			const drawing = stored.find((item) => item.id === id)
			return (
				drawing !== undefined &&
				!followsDrawing(alert.condition.script, drawing.anchors, scale === 'log')
			)
		})
		if (moved.length === 0) return undefined
		const timer = setTimeout(() => {
			const now = latest.current
			const choices = new Map(
				drawingChoices(now.state, now.data, now.session).map((choice) => [
					choice.condition.scriptId,
					choice,
				]),
			)
			for (const alert of moved) {
				if (alert.condition.kind !== 'indicator') continue
				const { rule, indicator } = splitRule(alert.condition)
				const choice = choices.get(indicator.scriptId)
				const target = choice?.lines?.targets.find(
					({ code }) => code === rule?.target?.code,
				)
				if (!choice || !rule || !target) continue
				const next = { ...choice.condition, price: indicator.price }
				if (asked.current.get(alert.id) === next.script) continue
				asked.current.set(alert.id, next.script)
				mutate({
					id: alert.id,
					patch: { condition: withRule(next, { ...rule, target }) },
				})
			}
		}, SETTLE_MS)
		return () => clearTimeout(timer)
	}, [alerts, stored, instrumentId, scale, ready, mutate])
}
