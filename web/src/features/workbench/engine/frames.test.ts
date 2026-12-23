import { symbolFor } from './script-symbol'
import { analyze } from '@nkedge/script'
import { beforeEach, describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { frameCodes, frameSetOf } from './frames'
import { executeScript } from './run-script'
import { setNativeResolutions } from './resolutions'

beforeEach(() => setNativeResolutions(['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']))

const SOURCE = `indicator "T"
param tf = "1H" { options: ["15m", "1H", "2H", "1M"] }
show on tf { close }
show on "1D" { close }
`

const bars = (count: number, seconds: number, start = 1_767_571_200): Bar[] =>
	Array.from({ length: count }, (_, index) => ({
		time: start + index * seconds,
		open: index,
		high: index + 1,
		low: index - 1,
		close: index,
		volume: 1,
	}))

describe('frameCodes', () => {
	const analysis = analyze(SOURCE)

	it('maps the timeframes a script reads to resolutions', () => {
		expect(frameCodes(analysis, { tf: '1H' }, 60)).toEqual(['H1', 'D1'])
		expect(frameCodes(analysis, { tf: '15m' }, 60)).toEqual(['M15', 'D1'])
	})

	it('leaves out the chart timeframe and the ones the API does not serve', () => {
		expect(frameCodes(analysis, { tf: '1H' }, 3600)).toEqual(['D1'])
		expect(frameCodes(analysis, { tf: '2H' }, 60)).toEqual(['H2', 'D1'])
		expect(frameCodes(analysis, { tf: '1M' }, 60)).toEqual(['D1', 'MN1'])
	})
})

describe('frameSetOf', () => {
	it('keys candles by seconds with times in milliseconds', () => {
		const set = frameSetOf({ H1: bars(2, 3600) })
		expect(Object.keys(set)).toEqual(['3600'])
		expect(set[3600]?.[0]?.time).toBe(1_767_571_200_000)
	})
})

describe('executeScript with frames', () => {
	it('reads the supplied higher frame', () => {
		const chart = bars(180, 60)
		const frame = bars(5, 3600).map((bar) => ({ ...bar, close: 500 }))
		const run = executeScript(
			analyze('indicator "T"\nshow on "1H" { close }'),
			chart,
			60,
			{},
			symbolFor('X', undefined),
			{},
			frameSetOf({ H1: frame }),
		)
		expect(run.error).toBeUndefined()
		const model = run.models[0]
		const points = model?.kind === 'line' ? model.points : []
		const known = points.flatMap((point) => (point.value === undefined ? [] : [point.value]))
		expect(known.length).toBeGreaterThan(0)
		expect(known.every((value) => value === 500)).toBe(true)
	})
})
