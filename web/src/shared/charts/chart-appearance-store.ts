import { createDocument, useDocument } from '@/shared/workspace'

import { chartAppearanceSchema } from './chart-appearance'
import type { ChartAppearance, ChartColorKey } from './chart-appearance'

const NOTHING: ChartAppearance = {}

const document = createDocument<ChartAppearance>({
	key: 'chart.appearance',
	fallback: NOTHING,
	parse: (stored) => {
		const parsed = chartAppearanceSchema.safeParse(stored)
		return parsed.success ? parsed.data : NOTHING
	},
	legacyKey: 'nkedge-chart-appearance',
})

export const chartAppearanceStore = {
	get: document.get,
	setColor: (key: ChartColorKey, color: string) =>
		document.update((current) => ({ ...current, [key]: color })),
	resetColor: (key: ChartColorKey) =>
		document.update((current) => {
			const next = { ...current }
			delete next[key]
			return next
		}),
	resetAll: () => document.set(NOTHING),
	subscribe: document.subscribe,
}

export const useChartAppearance = () => useDocument(document)
