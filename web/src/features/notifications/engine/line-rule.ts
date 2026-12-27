import type { ConditionOf } from '../api/alerts-api'
import { notificationsCopy } from '../copy'

type IndicatorCondition = ConditionOf<'indicator'>

export type AlertLine = { name: string; code: string }

export type LineSet = {
	lines: readonly AlertLine[]
	targets: readonly AlertLine[]
	against: string
	value: string
}

export const RULE_DIRECTIONS = ['either', 'up', 'down'] as const
export type RuleDirection = (typeof RULE_DIRECTIONS)[number]

export type LineRule = {
	line: AlertLine
	direction: RuleDirection
	target: AlertLine | undefined
	value: string
}

const FIRES: Readonly<Record<RuleDirection, string>> = {
	either: 'alertUp or alertDown',
	up: 'alertUp',
	down: 'alertDown',
}

const TAIL =
	/\n\nalertLine = (.+) # (.*)\nalertTarget = (.+) # (.*)\nalertUp = .+\nalertDown = .+\nalert when (.+) as ".*"\n$/

const plain = (name: string): string => name.replaceAll(/["\\\r\n]/g, ' ').trim()

const decimal = (value: string): string => String(Number(value))

const targetName = ({ target, value }: LineRule): string =>
	target ? (target.code === 'close' ? target.name.toLowerCase() : target.name) : decimal(value)

export const ruleTitle = (rule: LineRule): string =>
	plain(notificationsCopy.words.line[rule.direction](rule.line.name, targetName(rule))).slice(
		0,
		200,
	)

export const withRule = (condition: IndicatorCondition, rule: LineRule): IndicatorCondition => {
	const title = ruleTitle(rule)
	const target = rule.target ?? { name: '', code: decimal(rule.value) }
	return {
		...condition,
		source: 'alerts',
		title,
		script: `${condition.script}

alertLine = ${rule.line.code} # ${plain(rule.line.name)}
alertTarget = ${target.code} # ${plain(target.name)}
alertUp = crossover(alertLine, alertTarget)
alertDown = crossunder(alertLine, alertTarget)
alert when ${FIRES[rule.direction]} as "${title}"
`,
	}
}

export const splitRule = (
	condition: IndicatorCondition,
): { indicator: IndicatorCondition; rule: LineRule | undefined } => {
	const found = TAIL.exec(condition.script)
	if (!found) return { indicator: condition, rule: undefined }
	const [tail, line = '', lineName = '', target = '', namedTarget = '', fires] = found
	return {
		indicator: {
			...condition,
			title: undefined,
			script: condition.script.slice(0, -tail.length),
		},
		rule: {
			line: { name: lineName, code: line },
			direction: RULE_DIRECTIONS.find((direction) => FIRES[direction] === fires) ?? 'either',
			target: namedTarget ? { name: namedTarget, code: target } : undefined,
			value: namedTarget ? '' : target,
		},
	}
}

export const firstRule = (set: LineSet): LineRule | undefined => {
	const [line] = set.lines
	return (
		line && {
			line,
			direction: 'either',
			target: set.targets.find(({ code }) => code === set.against && code !== line.code),
			value: set.value,
		}
	)
}
