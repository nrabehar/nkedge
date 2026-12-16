import { describe, expect, it, vi } from 'vitest'

import { cursorSync } from './cursor-sync'

describe('cursorSync', () => {
	it('notifies subscribers only when the shared cursor changes', () => {
		const listener = vi.fn()
		const stop = cursorSync.subscribe(listener)
		cursorSync.set('a', 10)
		cursorSync.set('a', 10)
		cursorSync.set('b', 10)
		stop()
		cursorSync.set('a', 11)
		expect(listener).toHaveBeenCalledTimes(2)
		expect(cursorSync.get()).toEqual({ source: 'a', time: 11 })
	})
})
