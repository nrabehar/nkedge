import { resolveParams } from '@nkedge/script'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'

import { toast } from '@ui/toast-manager'

import { fetchBars } from '../api/chart-api'
import { evaluateEvents, evaluatePrice, initialCursor } from '../engine/alert-eval'
import type { Evaluation } from '../engine/alert-eval'
import { scriptEvents } from '../engine/alert-events'
import { formatBarTime, formatLevel } from '../engine/format'
import { formatMessage } from '../engine/alert-message'
import { playBeep, showNotification } from '../engine/alert-notify'
import { compileCached } from '../engine/compile-cache'
import { frameCodes } from '../engine/frames'
import { symbolFor } from '../engine/script-symbol'
import { infoOf, secondsOf } from '../engine/resolutions'
import { useFrames } from '../hooks/use-frames'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { findScript } from '../library/script-library'
import { workbenchCopy } from '../copy'
import type { AlertOptions, AlertRule } from '../state/alert-schema'
import { applyEvaluation, updateAlert } from '../state/alert-state'
import type { UserScript } from '../state/workbench-state'
import { workbenchStore } from '../state/workbench-store'
import { useChartSettings } from '../state/chart-settings-store'
import { useChartLimits, within } from '../hooks/use-chart-limits'

type AlertWatcherProps = {
	rule: AlertRule
	scripts: readonly UserScript[]
	options: AlertOptions
}

const unchanged = (rule: AlertRule, evaluation: Evaluation): boolean =>
	evaluation.fires.length === 0 &&
	!evaluation.disable &&
	rule.seen === evaluation.cursor.seen &&
	rule.reference === evaluation.cursor.reference &&
	rule.firedBar === evaluation.cursor.firedBar

export const AlertWatcher = ({ rule, scripts, options }: AlertWatcherProps) => {
	const copy = workbenchCopy.alerts
	const step = secondsOf(rule.resolution)
	const condition = rule.condition
	const settings = useChartSettings()
	const { pitch, volume, length, poll } = settings.alerts
	const limit = within(settings.data.pageSize, useChartLimits()?.candles.max)
	const every = poll * 1000

	const analysis = useMemo(() => {
		if (condition.kind !== 'script') return undefined
		const entry = findScript(scripts, condition.scriptId)
		if (!entry) return undefined
		const compiled = compileCached(entry.source)
		return compiled.runnable ? compiled.analysis : undefined
	}, [condition, scripts])

	const codes = useMemo(
		() =>
			analysis && condition.kind === 'script'
				? frameCodes(analysis, resolveParams(analysis.params, condition.params), step)
				: [],
		[analysis, condition, step],
	)
	const frames = useFrames(rule.instrumentId, rule.price, codes)
	const zone = useInstrumentDetails(rule.instrumentId).data?.timezone
	const framesReady = codes.length === 0 || Object.keys(frames).length > 0

	const query = useQuery({
		queryKey: ['alert-bars', rule.instrumentId, rule.resolution, rule.price, limit],
		queryFn: () =>
			fetchBars({
				instrument: rule.instrumentId,
				resolution: rule.resolution,
				price: rule.price,
				limit,
			}),
		refetchInterval: every,
		refetchIntervalInBackground: true,
		staleTime: every / 2,
	})
	const bars = query.data

	useEffect(() => {
		const live = workbenchStore.get().alerts.find((item) => item.id === rule.id)
		if (!live?.enabled || !bars || bars.length === 0 || !framesReady) return
		if (live.seen === undefined) {
			workbenchStore.update((state) =>
				updateAlert(state, rule.id, initialCursor(bars, rule.trigger)),
			)
			return
		}
		const cursor = { seen: live.seen, reference: live.reference, firedBar: live.firedBar }
		let evaluation: Evaluation
		if (condition.kind === 'price') {
			evaluation = evaluatePrice(condition, rule.trigger, cursor, bars)
		} else {
			if (!analysis) return
			evaluation = evaluateEvents(
				scriptEvents(analysis, condition, bars, step, symbolFor(rule.symbol, zone), frames),
				rule.trigger,
				cursor,
				bars,
			)
		}
		if (unchanged(live, evaluation)) return
		const level = condition.kind === 'price' ? formatLevel(condition.level) : ''
		const describe = (fire: Evaluation['fires'][number]): string => {
			const base =
				fire.text ??
				(fire.direction === 'down' ? copy.fired.down(level) : copy.fired.up(level))
			if (rule.message === '') return base
			return formatMessage(rule.message, {
				symbol: rule.symbol,
				interval: infoOf(rule.resolution)?.label ?? '',
				time: formatBarTime(fire.barTime),
				level,
				text: base,
			})
		}
		workbenchStore.update((state) =>
			applyEvaluation(state, rule.id, evaluation, {
				describe,
				now: Date.now(),
				newId: () => crypto.randomUUID(),
			}),
		)
		for (const fire of evaluation.fires) {
			const text = `${rule.symbol} · ${describe(fire)}`
			toast.info(rule.name, text)
			if (options.notify) showNotification(rule.name, text)
		}
		if (evaluation.fires.length > 0 && options.sound) playBeep({ pitch, volume, length })
	}, [
		bars,
		rule,
		condition,
		analysis,
		frames,
		framesReady,
		step,
		options,
		copy,
		zone,
		pitch,
		volume,
		length,
	])

	return null
}
