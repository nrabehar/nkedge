import type { AlertCondition, AlertTrigger, ServerAlert } from '../api/alerts-api'
import { notificationsCopy } from '../copy'

const copy = notificationsCopy.words

const compact = (value: number): string => String(Number(value.toPrecision(12)))

export const lengthText = (minutes: number): string => {
	if (minutes >= 1440 && minutes % 1440 === 0) return copy.days(minutes / 1440)
	if (minutes >= 60 && minutes % 60 === 0) return copy.hours(minutes / 60)
	return copy.minutes(minutes)
}

export const conditionText = (condition: AlertCondition): string => {
	switch (condition.kind) {
		case 'price':
			return copy.price[condition.direction](compact(condition.level))
		case 'move':
			return copy.move[condition.direction](
				compact(condition.percent),
				lengthText(condition.minutes),
			)
		case 'indicator':
			if (condition.scriptId.startsWith('drawing:') && condition.title)
				return copy.drawing(condition.title)
			return condition.title
				? copy.indicatorTitle(condition.scriptName, condition.title)
				: condition.source === 'orders'
					? copy.indicatorOrders(condition.scriptName)
					: copy.indicator(condition.scriptName)
		case 'signal':
			return copy.signal[condition.events](copy.sides[condition.side])
		case 'release':
			return copy.release(
				copy.importance[condition.minImportance] ?? '',
				lengthText(condition.minutes),
				condition.subjects.join(', '),
			)
		case 'bias':
			return copy.bias[condition.turns]
		case 'silence':
			return copy.silence(lengthText(condition.minutes))
		case 'scan':
			return copy.scan[condition.change](condition.viewName)
	}
}

export const suggestedName = (condition: AlertCondition, symbol: string | undefined): string => {
	const text = conditionText(condition)
	return symbol ? `${symbol} ${text}` : text.charAt(0).toUpperCase() + text.slice(1)
}

export const alertSentence = (alert: ServerAlert): string =>
	suggestedName(alert.condition, alert.symbol ?? undefined)

export const REPEATS_BY_KIND: Readonly<Record<AlertCondition['kind'], readonly AlertTrigger[]>> = {
	price: ['once', 'perBar', 'perBarClose', 'always'],
	move: ['once', 'always'],
	indicator: ['once', 'perBarClose', 'always'],
	signal: ['always', 'once'],
	release: ['always', 'once'],
	bias: ['always', 'once'],
	silence: ['always', 'once'],
	scan: ['always', 'once'],
}

export const usesBars = (kind: AlertCondition['kind'], trigger: AlertTrigger): boolean =>
	kind === 'indicator' ||
	(kind === 'price' && (trigger === 'perBar' || trigger === 'perBarClose'))

export const placeholdersOf = (kind: AlertCondition['kind']): readonly string[] => {
	if (kind === 'price' || kind === 'move')
		return ['{{symbol}}', '{{price}}', '{{level}}', '{{time}}', '{{interval}}', '{{text}}']
	if (kind === 'indicator')
		return ['{{symbol}}', '{{price}}', '{{time}}', '{{interval}}', '{{text}}']
	return ['{{symbol}}', '{{time}}', '{{text}}']
}
