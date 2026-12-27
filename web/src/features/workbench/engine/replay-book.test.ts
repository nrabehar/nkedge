import { describe, expect, it } from 'vitest'

import { DEFAULT_PAPER_SETTINGS } from '../state/paper-schema'
import type { PaperAccount } from '../state/paper-schema'

import type { Bar } from './bar'
import { open } from './paper'
import { accountAt, advanceBook, startBook, writeBook } from './replay-book'

const bars: Bar[] = [100, 104, 111, 90].map((close, time) => ({
	time,
	open: close,
	high: close + 1,
	low: close - 1,
	close,
	volume: 1,
}))
const request = {
	id: 'a',
	instrumentId: 'eur',
	symbol: 'EURUSD',
	side: 'buy',
	qty: 1,
	target: 110,
} as const

const bought = () => {
	const book = startBook('eur', 0, { ...DEFAULT_PAPER_SETTINGS, commission: 0 })
	const account = open(book.start, request, 100, 0, new Map()) as PaperAccount
	return writeBook(book, 0, account)
}

describe('replay book', () => {
	it('reaches the target while the replay moves forward', () => {
		const later = advanceBook(bought(), bars, 2)
		expect(accountAt(later, 2).positions).toHaveLength(0)
		expect(accountAt(later, 2).history[0]).toMatchObject({ exit: 110, reason: 'target' })
	})

	it('shows the past again when stepping back', () => {
		const later = advanceBook(bought(), bars, 2)
		expect(accountAt(later, 1).positions).toHaveLength(1)
	})

	it('forgets what came after a decision taken in the past', () => {
		const later = advanceBook(bought(), bars, 2)
		const rewritten = writeBook(later, 1, later.start)
		expect(accountAt(rewritten, 3)).toBe(later.start)
	})
})
