import { describe, expect, it } from 'vitest'

import { newAccount } from '../state/paper-schema'
import type { PaperAccount } from '../state/paper-schema'

import { open, place } from './paper'
import { amend } from './paper-amend'

const request = { id: 'a', instrumentId: 'eur', symbol: 'EURUSD', side: 'buy', qty: 10 } as const
const at = (price: number) => new Map([['eur', price]])
const holding = open(newAccount(), request, 100, 0, at(100)) as PaperAccount
const waiting = place(newAccount(), request, 'limit', 90, 0) as PaperAccount

describe('amend', () => {
	it('sets, moves and removes the stop of a position', () => {
		const set = amend(holding, 'a', 'stop', 95, at(100)) as PaperAccount
		expect(set.positions[0]?.stop).toBe(95)
		const removed = amend(set, 'a', 'stop', undefined, at(100)) as PaperAccount
		expect(removed.positions[0]).not.toHaveProperty('stop')
	})

	it('lets a stop lock in a gain but never sit past the current price', () => {
		expect(typeof amend(holding, 'a', 'stop', 105, at(110))).toBe('object')
		expect(amend(holding, 'a', 'stop', 115, at(110))).toBe('levels')
	})

	it('moves a waiting order and keeps its levels coherent', () => {
		const moved = amend(waiting, 'a', 'price', 92, at(100)) as PaperAccount
		expect(moved.orders[0]?.price).toBe(92)
		expect(amend(waiting, 'a', 'target', 80, at(100))).toBe('levels')
	})
})
