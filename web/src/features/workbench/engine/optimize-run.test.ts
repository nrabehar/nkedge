import { symbolFor } from './script-symbol'
import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { runOptimization } from './optimize-run'

const SOURCE = [
	'strategy("S", overlay=True, size=10)',
	'',
	'length: int = input(5, min=2, max=50)',
	'average = sma(close, length)',
	'',
	'enter long when crossover(close, average) as "Buy"',
	'exit long when crossunder(close, average) as "Sell"',
	'',
].join('\n')

const bars: Bar[] = Array.from({ length: 200 }, (_, index) => {
	const close = 100 + Math.sin(index / 6) * 8 + index * 0.03
	return {
		time: 1_767_571_200 + index * 3600,
		open: close - 0.2,
		high: close + 1,
		low: close - 1,
		close,
		volume: 10,
	}
})

const job = {
	source: SOURCE,
	bars,
	step: 3600,
	symbol: symbolFor('T', undefined),
	params: {},
	properties: {},
	frames: {},
	grid: { length: [3, 5, 8] },
	metric: 'netProfit',
	validation: 0.25,
	top: 2,
}

describe('running an optimization', () => {
	it('ranks the grid on the training bars and scores the held-out tail', () => {
		const seen: number[] = []
		const result = runOptimization(job, (done) => seen.push(done))
		expect(seen).toEqual([1, 2, 3])
		expect(result).toMatchObject({ combinations: 3, trainingBars: 150, validationBars: 50 })
		expect(result.results).toHaveLength(2)
		expect(result.results[0]?.validation).toBeDefined()
		const [first, second] = result.results
		expect(first?.score ?? 0).toBeGreaterThanOrEqual(second?.score ?? 0)
	})

	it('refuses a script with errors', () => {
		expect(() => runOptimization({ ...job, source: 'strategy("S"\nenter long when' })).toThrow()
	})
})
