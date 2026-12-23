import { CHART_FONTS } from '@/shared/charts/chart-options'
import { TickMarkType } from 'lightweight-charts'
import type { DeepPartial, Time, TimeChartOptions } from 'lightweight-charts'

import { formatCrosshairTime, formatTick } from '../engine/time-format'
import type { TickKind, TimeFormat } from '../engine/time-format'
import type { ChartSettings } from '../state/chart-settings'

import { realTime } from './time'

const TICK_KINDS: Readonly<Record<TickMarkType, TickKind>> = {
	[TickMarkType.Year]: 'year',
	[TickMarkType.Month]: 'month',
	[TickMarkType.DayOfMonth]: 'day',
	[TickMarkType.Time]: 'time',
	[TickMarkType.TimeWithSeconds]: 'seconds',
}

export const timeFormatOf = (settings: ChartSettings): TimeFormat => ({
	timezone: settings.symbol.timezone,
	dateFormat: settings.scales.dateFormat,
	hours12: settings.scales.hours12,
	weekday: settings.scales.dayOfWeek,
})

const seconds = (time: Time): number | undefined => (typeof time === 'number' ? time : undefined)

export const tickFormatter =
	(settings: ChartSettings) =>
	(time: Time, type: TickMarkType): string | null => {
		const value = seconds(time)
		return value === undefined
			? null
			: formatTick(realTime(value), TICK_KINDS[type], timeFormatOf(settings))
	}

export const crosshairFormatter =
	(settings: ChartSettings, withSeconds = false) =>
	(time: Time): string => {
		const value = seconds(time)
		return value === undefined
			? ''
			: formatCrosshairTime(realTime(value), timeFormatOf(settings), withSeconds)
	}

export const chartOptionsFrom = (
	settings: ChartSettings,
	withSeconds = false,
): DeepPartial<TimeChartOptions> => {
	const { canvas } = settings
	return {
		layout: { fontSize: canvas.textSize, fontFamily: CHART_FONTS[canvas.font] },
		grid: { vertLines: { visible: canvas.vertGrid }, horzLines: { visible: canvas.horzGrid } },
		rightPriceScale: {
			scaleMargins: { top: canvas.marginTop / 100, bottom: canvas.marginBottom / 100 },
		},
		timeScale: {
			rightOffset: canvas.marginRight,
			secondsVisible: withSeconds,
			tickMarkFormatter: tickFormatter(settings),
		},
		localization: { timeFormatter: crosshairFormatter(settings, withSeconds) },
	}
}
