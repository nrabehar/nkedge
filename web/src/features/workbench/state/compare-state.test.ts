import { describe, expect, it } from 'vitest'

import { addCompare, removeCompare } from './compare-state'
import { DEFAULT_STATE, parseState } from './workbench-state'

const item = (id: string) => ({ id, symbol: id.toUpperCase(), name: id })
const MOST = 6

describe('compare state', () => {
	it('adds an instrument once', () => {
		const once = addCompare(DEFAULT_STATE, item('a'), MOST)
		expect(addCompare(once, item('a'), MOST).compare).toHaveLength(1)
	})
	it('ignores the charted instrument', () => {
		const state = { ...DEFAULT_STATE, instrumentId: 'main' }
		expect(addCompare(state, item('main'), MOST).compare).toEqual([])
	})
	it('caps the number of compared symbols', () => {
		let state = DEFAULT_STATE
		for (let index = 0; index < MOST + 2; index += 1) {
			state = addCompare(state, item(`s${index}`), MOST)
		}
		expect(state.compare).toHaveLength(MOST)
	})
	it('removes by id', () => {
		const state = addCompare(addCompare(DEFAULT_STATE, item('a'), MOST), item('b'), MOST)
		expect(removeCompare(state, 'a').compare.map((entry) => entry.id)).toEqual(['b'])
	})
	it('parses stored state saved before compare existed', () => {
		const { compare: _unused, ...legacy } = DEFAULT_STATE
		expect(parseState(legacy).compare).toEqual([])
	})
})
