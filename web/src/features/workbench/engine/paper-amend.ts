import type { PaperAccount } from '../state/paper-schema'

import { levelsValid } from './paper'
import type { Prices, Rejection } from './paper'

export type LevelKind = 'stop' | 'target' | 'price'

const withLevel = <Item extends { stop?: number | undefined; target?: number | undefined }>(
	item: Item,
	kind: 'stop' | 'target',
	value: number | undefined,
): Item => {
	const next = { ...item }
	if (value === undefined) delete next[kind]
	else next[kind] = value
	return next
}

export const amend = (
	account: PaperAccount,
	id: string,
	kind: LevelKind,
	value: number | undefined,
	prices: Prices,
): PaperAccount | Rejection => {
	if (value !== undefined && !(value > 0)) return 'levels'
	const position = account.positions.find((item) => item.id === id)
	if (position) {
		if (kind === 'price') return account
		const next = withLevel(position, kind, value)
		const reference = prices.get(position.instrumentId) ?? position.entry
		const { stop, target } = kind === 'stop' ? { stop: value } : { target: value }
		if (!levelsValid(position.side, reference, stop, target)) return 'levels'
		return {
			...account,
			positions: account.positions.map((item) => (item.id === id ? next : item)),
		}
	}
	const order = account.orders.find((item) => item.id === id)
	if (!order) return account
	const next =
		kind === 'price' ? { ...order, price: value ?? order.price } : withLevel(order, kind, value)
	if (!levelsValid(next.side, next.price, next.stop, next.target)) return 'levels'
	return { ...account, orders: account.orders.map((item) => (item.id === id ? next : item)) }
}
