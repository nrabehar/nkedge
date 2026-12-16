import { describe, expect, it } from 'vitest'

import { MAX_COMPARE } from '../engine/compare'

import { addCompare, removeCompare } from './compare-state'
import { DEFAULT_STATE, parseState } from './workbench-state'

const item = (id: string) => ({ id, symbol: id.toUpperCase(), name: id })

describe('compare state', () => {
	it('adds an instrument once', () => {
		const once = addCompare(DEFAULT_STATE, item('a'))
		expect(addCompare(once, item('a')).compare).toHaveLength(1)
	})
	it('ignores the charted instrument', () => {
		const state = { ...DEFAULT_STATE, instrumentId: 'main' }
		expect(addCompare(state, item('main')).compare).toEqual([])
	})
	it('caps the number of compared symbols', () => {
		let state = DEFAULT_STATE
		for (let index = 0; index < MAX_COMPARE + 2; index += 1) {
			state = addCompare(state, item(`s${index}`))
		}
		expect(state.compare).toHaveLength(MAX_COMPARE)
	})
	it('removes by id', () => {
		const state = addCompare(addCompare(DEFAULT_STATE, item('a')), item('b'))
		expect(removeCompare(state, 'a').compare.map((entry) => entry.id)).toEqual(['b'])
	})
	it('parses stored state saved before compare existed', () => {
		const { compare: _unused, ...legacy } = DEFAULT_STATE
		expect(parseState(legacy).compare).toEqual([])
	})
})
