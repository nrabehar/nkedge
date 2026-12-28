import type { AlertTrigger, NewAlert, PriceDirection, PriceSide } from '../api/alerts-api'

type ParamValue = number | boolean | string | null

export type BrowserRule = {
	name: string
	instrumentId: string
	resolution: string
	price: PriceSide
	condition:
		| {
				kind: 'price'
				level: number
				direction: Extract<PriceDirection, 'crossing' | 'up' | 'down'>
		  }
		| {
				kind: 'script'
				scriptId: string
				source: 'alerts' | 'orders'
				title?: string | undefined
				params: Record<string, ParamValue>
		  }
	trigger: Exclude<AlertTrigger, 'always'>
	message: string
	enabled: boolean
}

export type RuleScript = { name: string; source: string; libraries: Record<string, string> }

export const alertOfRule = (
	rule: BrowserRule,
	scriptOf: (id: string) => RuleScript | undefined,
): NewAlert | undefined => {
	const shared = {
		name: rule.name.slice(0, 120),
		instrumentId: rule.instrumentId,
		resolution: rule.resolution,
		message: rule.message.slice(0, 1000),
		enabled: rule.enabled,
	}
	const { condition } = rule
	if (condition.kind === 'price') {
		return { ...shared, trigger: rule.trigger, condition: { ...condition, price: rule.price } }
	}
	const script = scriptOf(condition.scriptId)
	if (!script) return undefined
	return {
		...shared,
		trigger: rule.trigger === 'perBar' ? 'always' : rule.trigger,
		condition: {
			kind: 'indicator',
			scriptId: condition.scriptId,
			scriptName: script.name,
			script: script.source,
			libraries: script.libraries,
			source: condition.source,
			title: condition.title,
			params: condition.params,
			price: rule.price,
		},
	}
}
