import { describe, expect, it } from 'vitest'

import { mergeValues, sameValue } from './merge'

const line = (id: string, price: number) => ({ id, price })

describe('mergeValues', () => {
	it('keeps what each device drew', () => {
		const base = [line('a', 1)]
		expect(
			mergeValues({
				base,
				local: [line('a', 1), line('b', 2)],
				remote: [line('a', 1), line('c', 3)],
				prefer: 'local',
			}),
		).toEqual([line('a', 1), line('c', 3), line('b', 2)])
	})

	it('removes what one device deleted and the other left alone', () => {
		const base = [line('a', 1), line('b', 2)]
		expect(
			mergeValues({
				base,
				local: [line('b', 2)],
				remote: [line('a', 1), line('b', 9)],
				prefer: 'local',
			}),
		).toEqual([line('b', 9)])
	})

	it('keeps an item that was deleted here but changed there', () => {
		expect(
			mergeValues({
				base: [line('a', 1)],
				local: [],
				remote: [line('a', 5)],
				prefer: 'local',
			}),
		).toEqual([line('a', 5)])
	})

	it('merges settings field by field and settles real conflicts by preference', () => {
		const base = { grid: true, sizes: { font: 12, line: 1 } }
		const local = { grid: false, sizes: { font: 14, line: 1 } }
		const remote = { grid: true, sizes: { font: 16, line: 2 } }
		expect(mergeValues({ base, local, remote, prefer: 'local' })).toEqual({
			grid: false,
			sizes: { font: 14, line: 2 },
		})
		expect(mergeValues({ base, local, remote, prefer: 'remote' })).toEqual({
			grid: false,
			sizes: { font: 16, line: 2 },
		})
	})

	it('joins two devices that never met without losing anything', () => {
		expect(
			mergeValues({
				base: undefined,
				local: { theme: 'dark', layouts: [line('a', 1)] },
				remote: { theme: 'light', layouts: [line('b', 2)] },
				prefer: 'remote',
			}),
		).toEqual({ theme: 'light', layouts: [line('b', 2), line('a', 1)] })
	})

	it('treats favourites as a set and keeps a new order', () => {
		expect(
			mergeValues({
				base: ['1m', '5m', '1h'],
				local: ['1h', '1m'],
				remote: ['1m', '5m', '1h', '4h'],
				prefer: 'local',
			}),
		).toEqual(['1h', '1m', '4h'])
	})
})

describe('sameValue', () => {
	it('ignores absent fields but not empty ones', () => {
		expect(sameValue({ a: 1, b: undefined }, { a: 1 })).toBe(true)
		expect(sameValue({ a: 1, b: null }, { a: 1 })).toBe(false)
		expect(sameValue({ a: undefined }, { b: undefined })).toBe(true)
	})
})
