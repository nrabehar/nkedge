import type { IndicatorChoice } from '#/notifications'

import { findScript } from '../library/script-library'
import { SCRIPT_SOURCES } from '../state/alert-schema'
import type { IndicatorInstance, UserScript } from '../state/workbench-state'

import { alertTitles } from './alert-events'
import { alertLines } from './alert-lines'
import { compileCached } from './compile-cache'
import { librariesOf } from './library-registry'

type Names = Readonly<Record<(typeof SCRIPT_SOURCES)[number], (script: string) => string>>

export const indicatorChoices = (
	indicators: readonly IndicatorInstance[],
	scripts: readonly UserScript[],
	price: 'bid' | 'ask' | 'mid',
	names: Names,
	priceName: string,
): IndicatorChoice[] =>
	indicators.flatMap((instance) => {
		const entry = findScript(scripts, instance.scriptId)
		if (!entry) return []
		const compiled = compileCached(entry.source)
		const { analysis, runnable, tool, strategy } = compiled
		if (!runnable || tool) return []
		const name = analysis.script.title || entry.name
		const params = instance.params
		return SCRIPT_SOURCES.flatMap((source) => {
			const titles = alertTitles(analysis, source)
			const lines =
				source === 'alerts' ? alertLines(entry.source, compiled, priceName) : undefined
			if ((titles.length === 0 && !lines) || (source === 'orders' && !strategy)) return []
			return [
				{
					key: `${instance.id}:${source}`,
					name: names[source](name),
					titles,
					lines,
					condition: {
						kind: 'indicator' as const,
						scriptId: instance.scriptId,
						scriptName: name,
						script: entry.source,
						libraries: librariesOf(entry.source),
						source,
						params,
						price,
					},
				},
			]
		})
	})
