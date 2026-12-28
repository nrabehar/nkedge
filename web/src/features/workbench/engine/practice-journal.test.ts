import { expect, it } from 'vitest'

import { close, open } from './paper'
import { practiceJournal } from './practice-journal'
import { newAccount } from '../state/paper-schema'

it('writes open and closed practice trades for the journal', () => {
	const request = {
		instrumentId: 'm',
		symbol: 'GOLD',
		side: 'sell' as const,
		qty: 2,
		stop: 110,
		target: undefined,
	}
	const first = open(newAccount(), { ...request, id: 'a' }, 100, 60, new Map())
	if (typeof first === 'string') throw new Error(first)
	const second = open(close(first, 'a', 90, 120), { ...request, id: 'b' }, 90, 180, new Map())
	if (typeof second === 'string') throw new Error(second)
	const { trades, startingBalance } = practiceJournal(second)
	expect(startingBalance).toBe(100_000)
	expect(trades).toMatchObject([
		{
			externalId: 'a',
			side: 'short',
			entryAt: '1970-01-01T00:01:00.000Z',
			exit: { price: 90, reason: 'manual', result: 20, at: '1970-01-01T00:02:00.000Z' },
		},
		{ externalId: 'b', stop: 110, target: null, exit: null },
	])
})
