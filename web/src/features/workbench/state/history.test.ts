import { describe, expect, it } from 'vitest'

import { COALESCE_MS, EMPTY_HISTORY, record, redo, undo } from './history'

const HISTORY_LIMIT = 100
import { addIndicator } from './workbench-state'
import { DEFAULT_STATE } from './workbench-state'

const withIndicator = (id: string) => addIndicator(DEFAULT_STATE, 'builtin:sma', id)

describe('history', () => {
	it('ignores changes outside the tracked slice', () => {
		const next = { ...DEFAULT_STATE, volume: !DEFAULT_STATE.volume }
		expect(record(EMPTY_HISTORY, DEFAULT_STATE, next, 1000, HISTORY_LIMIT)).toBe(EMPTY_HISTORY)
	})

	it('records a tracked change and undoes it', () => {
		const next = withIndicator('a')
		const history = record(EMPTY_HISTORY, DEFAULT_STATE, next, 1000, HISTORY_LIMIT)
		const travel = undo(history, next)
		expect(travel?.state.indicators).toEqual([])
		expect(travel?.history.future).toHaveLength(1)
	})

	it('keeps untracked fields while undoing', () => {
		const next = { ...withIndicator('a'), volume: false }
		const history = record(EMPTY_HISTORY, DEFAULT_STATE, next, 1000, HISTORY_LIMIT)
		expect(undo(history, next)?.state.volume).toBe(false)
	})

	it('redoes what was undone and clears the future on a new change', () => {
		const first = withIndicator('a')
		const history = record(EMPTY_HISTORY, DEFAULT_STATE, first, 1000, HISTORY_LIMIT)
		const back = undo(history, first)
		if (!back) throw new Error('expected an undo')
		const forward = redo(back.history, back.state)
		expect(forward?.state.indicators).toEqual(first.indicators)
		const other = withIndicator('b')
		const branched = record(back.history, back.state, other, 5000, HISTORY_LIMIT)
		expect(branched.future).toEqual([])
	})

	it('coalesces rapid edits into one step', () => {
		const first = withIndicator('a')
		const second = addIndicator(first, 'builtin:ema', 'b')
		let history = record(EMPTY_HISTORY, DEFAULT_STATE, first, 1000, HISTORY_LIMIT)
		history = record(history, first, second, 1000 + COALESCE_MS - 1, HISTORY_LIMIT)
		expect(history.past).toHaveLength(1)
		history = record(
			history,
			second,
			addIndicator(second, 'builtin:rsi', 'c'),
			1000 + COALESCE_MS * 4,
			HISTORY_LIMIT,
		)
		expect(history.past).toHaveLength(2)
	})

	it('bounds the number of steps', () => {
		let state = DEFAULT_STATE
		let history = EMPTY_HISTORY
		for (let index = 0; index < HISTORY_LIMIT + 20; index += 1) {
			const next = addIndicator(state, 'builtin:sma', String(index))
			history = record(history, state, next, index * COALESCE_MS * 2, HISTORY_LIMIT)
			state = next
		}
		expect(history.past).toHaveLength(HISTORY_LIMIT)
	})

	it('has nothing to undo or redo when empty', () => {
		expect(undo(EMPTY_HISTORY, DEFAULT_STATE)).toBeUndefined()
		expect(redo(EMPTY_HISTORY, DEFAULT_STATE)).toBeUndefined()
	})
})
