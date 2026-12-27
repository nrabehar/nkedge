import type { Analysis } from '@nkedge/script'

import type { ScriptCondition } from '../state/alert-schema'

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
