import { newAccount } from '../state/paper-schema'
import type {
	PaperAccount,
	PaperOrder,
	PaperPosition,
	PaperSettings,
	PaperTrade,
	Side,
} from '../state/paper-schema'

import type { Bar } from './bar'

export const MAX_HISTORY = 500

export type Request = {
	id: string
	instrumentId: string
	symbol: string
	side: Side
	qty: number
	stop?: number | undefined
	target?: number | undefined
}

export type Prices = ReadonlyMap<string, number>

const direction = (side: Side): 1 | -1 => (side === 'buy' ? 1 : -1)

const levels = (source: {
	stop?: number | undefined
	target?: number | undefined
}): { stop?: number; target?: number } => ({
	...(source.stop === undefined ? {} : { stop: source.stop }),
	...(source.target === undefined ? {} : { target: source.target }),
})

export const unrealized = (position: PaperPosition, price: number): number =>
	direction(position.side) * (price - position.entry) * position.qty

export const marginUsed = (account: PaperAccount): number =>
	account.positions.reduce(
		(sum, item) => sum + (item.qty * item.entry) / account.settings.leverage,
		0,
	)

export const floating = (account: PaperAccount, prices: Prices): number =>
	account.positions.reduce(
		(sum, item) => sum + unrealized(item, prices.get(item.instrumentId) ?? item.entry),
		0,
	)

export const equity = (account: PaperAccount, prices: Prices): number =>
	account.balance + floating(account, prices)

export const freeMargin = (account: PaperAccount, prices: Prices): number =>
	equity(account, prices) - marginUsed(account)

export const suggestedQuantity = (
	account: PaperAccount,
	prices: Prices,
	price: number | undefined,
	share: number,
): number | undefined => {
	if (price === undefined || price <= 0) return undefined
	const raw = (freeMargin(account, prices) * share * account.settings.leverage) / (100 * price)
	if (!(raw > 0)) return undefined
	const exponent = Math.floor(Math.log10(raw)) - 1
	const step = 10 ** exponent
	const decimals = Math.max(0, -exponent)
	return Number((Math.floor(raw / step) * step).toFixed(decimals))
}

const fee = (account: PaperAccount, qty: number, price: number): number =>
	qty * price * account.settings.commission

export type Rejection = 'quantity' | 'margin' | 'levels'

export const levelsValid = (side: Side, price: number, stop?: number, target?: number): boolean => {
	const sign = direction(side)
	if (stop !== undefined && (stop - price) * sign >= 0) return false
	return !(target !== undefined && (target - price) * sign <= 0)
}

export const open = (
	account: PaperAccount,
	request: Request,
	price: number,
	time: number,
	prices: Prices,
): PaperAccount | Rejection => {
	if (!(request.qty > 0) || !(price > 0)) return 'quantity'
	if (!levelsValid(request.side, price, request.stop, request.target)) return 'levels'
	const needed =
		(request.qty * price) / account.settings.leverage + fee(account, request.qty, price)
	if (needed > freeMargin(account, prices)) return 'margin'
	const position: PaperPosition = {
		id: request.id,
		instrumentId: request.instrumentId,
		symbol: request.symbol,
		side: request.side,
		qty: request.qty,
		entry: price,
		openedAt: time,
		...levels(request),
	}
	return {
		...account,
		balance: account.balance - fee(account, request.qty, price),
		positions: [...account.positions, position],
	}
}

export const place = (
	account: PaperAccount,
	request: Request,
	kind: PaperOrder['kind'],
	price: number,
	time: number,
): PaperAccount | Rejection => {
	if (!(request.qty > 0) || !(price > 0)) return 'quantity'
	if (!levelsValid(request.side, price, request.stop, request.target)) return 'levels'
	const order: PaperOrder = {
		id: request.id,
		instrumentId: request.instrumentId,
		symbol: request.symbol,
		side: request.side,
		qty: request.qty,
		kind,
		price,
		createdAt: time,
		...levels(request),
	}
	return { ...account, orders: [...account.orders, order] }
}

export const cancel = (account: PaperAccount, id: string): PaperAccount => ({
	...account,
	orders: account.orders.filter((item) => item.id !== id),
})

export const close = (
	account: PaperAccount,
	id: string,
	price: number,
	time: number,
	reason: PaperTrade['reason'] = 'manual',
): PaperAccount => {
	const position = account.positions.find((item) => item.id === id)
	if (!position) return account
	const exitFee = fee(account, position.qty, price)
	const commission = exitFee + fee(account, position.qty, position.entry)
	const pnl = unrealized(position, price)
	const trade: PaperTrade = {
		id: position.id,
		instrumentId: position.instrumentId,
		symbol: position.symbol,
		side: position.side,
		qty: position.qty,
		entry: position.entry,
		exit: price,
		openedAt: position.openedAt,
		closedAt: time,
		pnl,
		commission,
		reason,
	}
	return {
		...account,
		balance: account.balance + pnl - exitFee,
		positions: account.positions.filter((item) => item.id !== id),
		history: [...account.history, trade].slice(-MAX_HISTORY),
	}
}

const fills = (order: PaperOrder, bar: Bar): number | undefined => {
	const buy = order.side === 'buy'
	if (order.kind === 'limit') {
		if (buy && bar.low <= order.price) return Math.min(order.price, bar.open)
		if (!buy && bar.high >= order.price) return Math.max(order.price, bar.open)
		return undefined
	}
	if (buy && bar.high >= order.price) return Math.max(order.price, bar.open)
	if (!buy && bar.low <= order.price) return Math.min(order.price, bar.open)
	return undefined
}

const exitOf = (
	position: PaperPosition,
	bar: Bar,
): { price: number; reason: 'stop' | 'target' } | undefined => {
	const long = position.side === 'buy'
	const hitStop =
		position.stop !== undefined && (long ? bar.low <= position.stop : bar.high >= position.stop)
	if (hitStop && position.stop !== undefined) {
		return {
			price: long ? Math.min(position.stop, bar.open) : Math.max(position.stop, bar.open),
			reason: 'stop',
		}
	}
	const hitTarget =
		position.target !== undefined &&
		(long ? bar.high >= position.target : bar.low <= position.target)
	if (hitTarget && position.target !== undefined) {
		return { price: position.target, reason: 'target' }
	}
	return undefined
}

export const applyBars = (
	start: PaperAccount,
	instrumentId: string,
	bars: readonly Bar[],
	prices: Prices,
): PaperAccount => {
	let account = start
	for (const bar of bars) {
		for (const order of account.orders) {
			if (order.instrumentId !== instrumentId || bar.time < order.createdAt) continue
			const price = fills(order, bar)
			if (price === undefined) continue
			const request: Request = { ...order, qty: order.qty }
			const opened = open(cancel(account, order.id), request, price, bar.time, prices)
			account = typeof opened === 'string' ? cancel(account, order.id) : opened
		}
		for (const position of account.positions) {
			if (position.instrumentId !== instrumentId || bar.time <= position.openedAt) continue
			const hit = exitOf(position, bar)
			if (hit) account = close(account, position.id, hit.price, bar.time, hit.reason)
		}
	}
	return account
}

export const reconfigure = (account: PaperAccount, settings: PaperSettings): PaperAccount =>
	account.positions.length === 0 && account.orders.length === 0 && account.history.length === 0
		? newAccount(settings)
		: { ...account, settings }

export type Exposure = { symbol: string; instrumentId: string; notional: number; share: number }

export const exposures = (account: PaperAccount, prices: Prices): Exposure[] => {
	const totals = new Map<string, { symbol: string; notional: number }>()
	for (const item of account.positions) {
		const price = prices.get(item.instrumentId) ?? item.entry
		const previous = totals.get(item.instrumentId)
		totals.set(item.instrumentId, {
			symbol: item.symbol,
			notional: (previous?.notional ?? 0) + item.qty * price,
		})
	}
	const sum = [...totals.values()].reduce((total, item) => total + item.notional, 0)
	return [...totals.entries()]
		.map(([instrumentId, item]) => ({
			instrumentId,
			symbol: item.symbol,
			notional: item.notional,
			share: sum === 0 ? 0 : item.notional / sum,
		}))
		.toSorted((a, b) => b.notional - a.notional)
}

export type Summary = {
	trades: number
	wins: number
	winRate: number
	net: number
	grossProfit: number
	grossLoss: number
	profitFactor: number | undefined
}

export const summarize = (history: readonly PaperTrade[]): Summary => {
	let wins = 0
	let net = 0
	let grossProfit = 0
	let grossLoss = 0
	for (const trade of history) {
		const result = trade.pnl - trade.commission
		net += result
		if (result > 0) {
			wins += 1
			grossProfit += result
		} else {
			grossLoss += -result
		}
	}
	return {
		trades: history.length,
		wins,
		winRate: history.length === 0 ? 0 : (wins / history.length) * 100,
		net,
		grossProfit,
		grossLoss,
		profitFactor: grossLoss === 0 ? undefined : grossProfit / grossLoss,
	}
}

export const balanceCurve = (account: PaperAccount): number[] => {
	const curve = [account.settings.initial]
	let balance = account.settings.initial
	for (const trade of account.history) {
		balance += trade.pnl - trade.commission
		curve.push(balance)
	}
	return curve
}
