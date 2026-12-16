import { resolveParams, run } from '@nkedge/script'
import type { Analysis, Value } from '@nkedge/script'

import type { ScriptCondition } from '../state/alert-schema'

import type { Bar } from './bar'
import { NO_FRAMES } from './frames'
import type { FrameSet } from './frames'
import { priceDigits } from './format'
import type { ScriptEvent } from './alert-eval'
import { toCandles } from './run-script'

const orderText = (action: string, side: string | undefined, label: string): string => {
	const verb = action === 'enter' ? 'Enter' : action === 'exit' ? 'Exit' : 'Cancel'
	return [verb, side, label].filter((part) => part !== undefined && part !== '').join(' ')
}

export const scriptEvents = (
	analysis: Analysis,
	condition: ScriptCondition,
	bars: readonly Bar[],
	step: number,
	ticker: string,
	frames: FrameSet = NO_FRAMES,
): ScriptEvent[] => {
	if (bars.length === 0) return []
	const params: Record<string, Value> = resolveParams(analysis.params, condition.params)
	const result = run(analysis, toCandles(bars), {
		params,
		frames,
		liveLastBar: true,
		symbol: {
			ticker,
			timeframeSeconds: step,
			mintick: 10 ** -priceDigits(bars.at(-1)?.close),
		},
	})
	if (result.error) return []
	if (condition.source === 'alerts') {
		return result.alerts
			.filter((item) => condition.title === undefined || item.title === condition.title)
			.map((item) => ({ bar: item.bar, text: item.message }))
	}
	return result.orders
		.filter((item) => item.action !== 'cancel')
		.filter((item) => condition.title === undefined || item.label === condition.title)
		.map((item) => ({ bar: item.bar, text: orderText(item.action, item.side, item.label) }))
}

export const alertTitles = (analysis: Analysis, source: ScriptCondition['source']): string[] => {
	const titles = analysis.outputs
		.filter((plan) =>
			source === 'alerts'
				? plan.kind === 'alert'
				: plan.kind === 'enter' || plan.kind === 'exit',
		)
		.map((plan) => plan.title)
	return [...new Set(titles)]
}
