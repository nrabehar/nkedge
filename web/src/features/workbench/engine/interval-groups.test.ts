import { afterEach, describe, expect, it } from 'vitest'

import { barIntervals, customInterval, menuGroups } from './interval-groups'
import { infoOf, setNativeResolutions, tickCount } from './resolutions'

describe('infoOf', () => {
	it('derives custom intervals from the largest native source that divides them', () => {
		expect(infoOf('M7')?.source).toEqual({ code: 'M1', factor: 7 })
		expect(infoOf('M90')?.source).toEqual({ code: 'M30', factor: 3 })
		expect(infoOf('H8')?.source).toEqual({ code: 'H4', factor: 2 })
		expect(infoOf('D3')?.source).toEqual({ code: 'D1', factor: 3 })
		expect(infoOf('W2')?.source).toEqual({ code: 'W1', factor: 2 })
		expect(infoOf('MN6')?.source).toEqual({ code: 'D1', factor: 1 })
	})

	it('treats native resolutions as their own source', () => {
		expect(infoOf('M15')?.source).toBeUndefined()
		expect(infoOf('W1')?.source).toBeUndefined()
	})

	it('labels and measures intervals', () => {
		expect(infoOf('M90')).toMatchObject({ label: '90m', seconds: 5400 })
		expect(infoOf('MN1')).toMatchObject({ label: '1M', unit: 'MN' })
	})

	it('rejects malformed codes', () => {
		expect(infoOf('X5')).toBeUndefined()
		expect(infoOf('M0')).toBeUndefined()
		expect(infoOf('M')).toBeUndefined()
		expect(infoOf('M1.5')).toBeUndefined()
	})
})

describe('menu helpers', () => {
	it('sorts and dedupes the bar favorites', () => {
		expect(barIntervals(['H1', 'M5', 'H1', 'junk']).map((info) => info.code)).toEqual([
			'M5',
			'H1',
		])
	})

	it('adds custom favorites to their group', () => {
		const groups = menuGroups(['M7'])
		expect(groups.map((entry) => entry.group)).toEqual(['ticks', 'minutes', 'hours', 'days'])
		expect(groups[1]?.items.some((info) => info.code === 'M7')).toBe(true)
		expect(groups[3]?.items.map((info) => info.code)).toEqual(['D1', 'W1', 'MN1', 'MN3'])
	})

	it('builds a custom code only for positive integers', () => {
		expect(customInterval('H', 5)).toBe('H5')
		expect(customInterval('M', 0)).toBeUndefined()
		expect(customInterval('M', 2.5)).toBeUndefined()
	})
})

describe('native resolutions', () => {
	const defaults = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']

	afterEach(() => setNativeResolutions(defaults))

	it('hides sub-minute intervals when no source provides them', () => {
		expect(infoOf('S15')?.available).toBe(false)
		expect(menuGroups([]).some((entry) => entry.group === 'seconds')).toBe(false)
		expect(customInterval('S', 15)).toBeUndefined()
	})

	it('offers seconds once a source collects them', () => {
		setNativeResolutions(['S5', 'M1', 'H1'])
		expect(infoOf('S5')).toMatchObject({ available: true, source: undefined })
		expect(infoOf('S15')?.source).toEqual({ code: 'S5', factor: 3 })
		expect(infoOf('S1')?.available).toBe(false)
		expect(infoOf('M5')?.source).toEqual({ code: 'M1', factor: 5 })
		const seconds = menuGroups([]).find((entry) => entry.group === 'seconds')
		expect(seconds?.items.map((info) => info.code)).toEqual(['S5', 'S10', 'S15', 'S30', 'S45'])
		expect(customInterval('S', 20)).toBe('S20')
		expect(customInterval('S', 7)).toBeUndefined()
	})

	it('keeps the previous sources when the list is empty or invalid', () => {
		setNativeResolutions([])
		setNativeResolutions(['junk'])
		expect(infoOf('M1')?.source).toBeUndefined()
	})
})

describe('tick intervals', () => {
	it('parses tick codes as available live intervals', () => {
		expect(infoOf('T100')).toMatchObject({
			unit: 'T',
			count: 100,
			label: '100T',
			available: true,
		})
		expect(tickCount('T10')).toBe(10)
		expect(tickCount('M10')).toBeUndefined()
	})

	it('lists ticks first in the menu and never as a native source', () => {
		const groups = menuGroups([])
		expect(groups[0]?.group).toBe('ticks')
		expect(groups[0]?.items.map((info) => info.code)).toEqual(['T1', 'T10', 'T100', 'T1000'])
		setNativeResolutions(['T5', 'M1'])
		expect(infoOf('T5')?.source).toBeUndefined()
		expect(infoOf('M5')?.source).toEqual({ code: 'M1', factor: 5 })
		setNativeResolutions(['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'])
	})

	it('accepts custom tick counts', () => {
		expect(customInterval('T', 250)).toBe('T250')
	})
})
