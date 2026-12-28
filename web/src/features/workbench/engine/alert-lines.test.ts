import { run } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { withRule } from '#/notifications'
import type { LineSet } from '#/notifications'

import { BUNDLED_SCRIPTS } from '../library/bundled-library'

import { alertLines } from './alert-lines'
import { compileCached } from './compile-cache'
import { librariesOf } from './library-registry'

const linesOf = (source: string): LineSet | undefined =>
	alertLines(source, compileCached(source), 'The price')

const sourceOf = (id: string): string =>
	BUNDLED_SCRIPTS.find((script) => script.id === id)?.source ?? ''

describe('lines an alert can watch', () => {
	it('offers the lines and the fixed level of an oscillator', () => {
		const set = linesOf(sourceOf('builtin:stoch-rsi'))
		expect(set?.lines.map(({ name }) => name)).toEqual(['%K', '%D'])
		expect(set?.value).toBe('80')
		expect(set?.against).toBe('')
	})

	it('compares a line drawn on the price with the price', () => {
		const set = linesOf(sourceOf('builtin:ema'))
		expect(set?.against).toBe('close')
		expect(set?.targets[0]).toEqual({ name: 'The price', code: 'close' })
	})

	it('writes a rule that compiles for every line of every built-in script', () => {
		const broken = BUNDLED_SCRIPTS.flatMap(({ id, source }) => {
			const set = linesOf(source)
			if (!set) return []
			return set.lines.flatMap((line) =>
				[undefined, ...set.targets].flatMap((target) => {
					const { script, title } = withRule(
						{
							kind: 'indicator',
							scriptId: id,
							scriptName: id,
							script: source,
							libraries: librariesOf(source),
							source: 'alerts',
							params: {},
							price: 'bid',
						},
						{ line, target, direction: 'either', value: '-1.5' },
					)
					const { runnable, analysis } = compileCached(script)
					const found = analysis.outputs.some(
						(plan) => plan.kind === 'alert' && plan.title === title,
					)
					return runnable && found ? [] : [`${id} ${line.name}`]
				}),
			)
		})
		expect(broken).toEqual([])
	})

	it('rings on the bars where the line crosses the value', () => {
		const source = 'indicator("P")\n\nshow close as "Close"\n'
		const bars = [1, 3, 3, 1, 1, 4].map((close, at) => ({
			time: at * 60_000,
			open: close,
			high: close,
			low: close,
			close,
			volume: 1,
		}))
		const barsOf = (direction: 'either' | 'up' | 'down') => {
			const { script } = withRule(
				{
					kind: 'indicator',
					scriptId: 'p',
					scriptName: 'P',
					script: source,
					libraries: {},
					source: 'alerts',
					params: {},
					price: 'bid',
				},
				{
					line: { name: 'Close', code: 'close' },
					target: undefined,
					direction,
					value: '2',
				},
			)
			return run(compileCached(script).analysis, bars).alerts.map(({ bar }) => bar)
		}
		expect(barsOf('up')).toEqual([1, 5])
		expect(barsOf('down')).toEqual([3])
		expect(barsOf('either')).toEqual([1, 3, 5])
	})
})
