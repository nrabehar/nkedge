import { analyze } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { executeScript } from './run-script'
import { DEFAULT_SYMBOL } from './script-symbol'
import { missingShapes } from './shape-feeds'

const bars: Bar[] = Array.from({ length: 8 }, (_, index) => ({
	time: 1_700_000_000 + index * 3600,
	open: 10 + index,
	high: 12 + index,
	low: 9 + index,
	close: 11 + index,
	volume: 1,
}))

describe('shape feeds', () => {
	it('builds only the shapes that are wanted and not yet given', () => {
		expect(missingShapes(['shape:heikin', 'https://a.b/c'], {}, bars, 3600)).toHaveProperty(
			'shape:heikin',
		)
		expect(missingShapes(['https://a.b/c'], {}, bars, 3600)).toBeUndefined()
		expect(missingShapes(['shape:heikin'], { 'shape:heikin': [] }, bars, 3600)).toBeUndefined()
	})

	it('lets a script read the Heikin Ashi close', () => {
		const run = executeScript(
			analyze('indicator "T"\nshow shaped("heikin", "close")'),
			bars,
			3600,
			{},
			DEFAULT_SYMBOL,
		)
		expect(run.error).toBeUndefined()
		expect(run.models.length).toBe(1)
	})
})
