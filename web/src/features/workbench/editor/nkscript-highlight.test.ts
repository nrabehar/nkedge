import { describe, expect, it } from 'vitest'

import { highlightRanges } from './nkscript-highlight'

const classes = (text: string) =>
	highlightRanges(text).map((range) => [text.slice(range.from, range.to), range.className])

describe('highlightRanges', () => {
	it('classifies keywords, calls, numbers and colors', () => {
		expect(classes('let x = sma(close, 20) // note')).toEqual([
			['let', 'cm-nk-keyword'],
			['sma', 'cm-nk-function'],
			['close', 'cm-nk-builtin'],
			['20', 'cm-nk-number'],
			['// note', 'cm-nk-comment'],
		])
		expect(classes('show x { color: #2962FF }')).toContainEqual(['#2962FF', 'cm-nk-color'])
	})

	it('reads Python style comments, keywords and colors', () => {
		const text =
			'indicator("T", overlay=True)  # why\nx = 1 if close > open else None\nshow x, color=#2962FF'
		const found = classes(text)
		expect(found).toContainEqual(['# why', 'cm-nk-comment'])
		expect(found).toContainEqual(['True', 'cm-nk-keyword'])
		expect(found).toContainEqual(['else', 'cm-nk-keyword'])
		expect(found).toContainEqual(['None', 'cm-nk-keyword'])
		expect(found).toContainEqual(['#2962FF', 'cm-nk-color'])
		expect(found.filter(([, name]) => name === 'cm-nk-comment')).toHaveLength(1)
	})

	it('finds block comments between tokens and ignores comment markers in strings', () => {
		const text = 'show /* hi */ x as "a // b"'
		const found = classes(text)
		expect(found).toContainEqual(['/* hi */', 'cm-nk-comment'])
		expect(found).toContainEqual(['"a // b"', 'cm-nk-string'])
		expect(found.filter(([, name]) => name === 'cm-nk-comment')).toHaveLength(1)
	})

	it('returns ranges in order', () => {
		const ranges = highlightRanges('// a\nlet x = 1')
		const starts = ranges.map((range) => range.from)
		expect(starts).toEqual(starts.toSorted((a, b) => a - b))
	})
})
