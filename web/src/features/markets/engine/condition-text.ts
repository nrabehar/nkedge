import { frameName } from '#/analysis'

import { marketsCopy } from '../copy'
import type { Condition } from '../api/schemas'
import { typeName } from './words'

const { sentences, words, periods } = marketsCopy

export const conditionText = (condition: Condition): string => {
	switch (condition.kind) {
		case 'change': {
			const side = condition.side === 'up' ? words.rose : words.fell
			const period = periods[condition.period]
			return condition.percent === 0
				? sentences.changeAny(side, period)
				: sentences.change(side, String(condition.percent), period)
		}
		case 'average':
			return sentences.average(words[condition.side], condition.days)
		case 'volatility':
			return sentences.volatility(words[condition.level])
		case 'extreme':
			return sentences.extreme(words[condition.edge], periods[condition.period])
		case 'breakout':
			return sentences.breakout(condition.side === 'up' ? words.newHigh : words.newLow)
		case 'trend':
			return sentences.trend(frameName(condition.resolution), words[condition.side])
		case 'agreement':
			return sentences.agreement(words[condition.side])
		case 'advice': {
			const up = condition.side === 'up'
			if (condition.proven) return sentences.advice(up ? words.provenBuy : words.provenSell)
			return sentences.advice(up ? words.buy : words.sell)
		}
		case 'economy':
			return sentences.economy(condition.side === 'up' ? words.pushesUp : words.pushesDown)
		case 'release':
			return sentences.release(condition.hours, condition.due ? words.due : words.clear)
		case 'stretched':
			return sentences.stretched(words[condition.side])
		case 'streak':
			return sentences.streak(
				condition.side === 'up' ? words.rose : words.fell,
				condition.days,
			)
		case 'level':
			return sentences.level(words[condition.edge], String(condition.percent))
		case 'open':
			return sentences.open
		case 'type':
			return sentences.type(condition.types.map(typeName).join(', '))
	}
}
