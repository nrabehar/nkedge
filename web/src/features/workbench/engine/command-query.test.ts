import { describe, expect, it } from 'vitest'

import { intervalOf, matchesWord, parseCommand, splitWords } from './command-query'

describe('intervalOf', () => {
	it('reads the usual ways of writing a timeframe', () => {
		expect(intervalOf('4h')).toBe('H4')
		expect(intervalOf('15m')).toBe('M15')
		expect(intervalOf('15min')).toBe('M15')
		expect(intervalOf('d')).toBe('D1')
		expect(intervalOf('1W')).toBe('W1')
		expect(intervalOf('3mn')).toBe('MN3')
		expect(intervalOf('100t')).toBe('T100')
	})

	it('ignores words that are not timeframes', () => {
		expect(intervalOf('eth')).toBeUndefined()
		expect(intervalOf('rsi')).toBeUndefined()
		expect(intervalOf('0h')).toBeUndefined()
	})
})

describe('parseCommand', () => {
	it('takes the first timeframe out and keeps the other words in order', () => {
		expect(parseCommand('  eth 4h rsi  ')).toEqual({ interval: 'H4', words: ['eth', 'rsi'] })
		expect(parseCommand('btc 1h 4h')).toEqual({ interval: 'H1', words: ['btc', '4h'] })
		expect(parseCommand('')).toEqual({ interval: undefined, words: [] })
	})
})

describe('splitWords', () => {
	const catalog = [
		{ id: 'builtin:rsi', name: 'Relative Strength Index (RSI)' },
		{ id: 'builtin:ema', name: 'Moving Average Exponential' },
	]

	it('matches an indicator by its short id or by a whole word of its name', () => {
		expect(matchesWord(catalog[0]!, 'RSI')).toBe(true)
		expect(matchesWord(catalog[1]!, 'exponential')).toBe(true)
		expect(matchesWord(catalog[1]!, 'expo')).toBe(false)
	})

	it('picks the indicators and leaves the rest for the symbol search', () => {
		expect(splitWords(['eth', 'rsi', 'ema', 'rsi'], catalog)).toEqual({
			picked: catalog,
			rest: ['eth', 'rsi'],
		})
	})
})
