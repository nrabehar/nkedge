import { expect, it } from 'vitest'

import { tradeOfSignal } from './signal-trade'
import { makeSignal } from './test-fixtures'

it('fills a journal trade from the price that was reached, else from the order', () => {
	const order = makeSignal({ orderPrice: 1.1, stop: 1.09 })
	expect(tradeOfSignal(order)).toMatchObject({
		entry: 1.1,
		stop: 1.09,
		target: undefined,
		signal: { id: 'signal', model: 'Model' },
	})
	expect(tradeOfSignal({ ...order, entryPrice: 1.2 }).entry).toBe(1.2)
})
