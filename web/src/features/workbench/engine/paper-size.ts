import type { PaperAccount, Side } from '../state/paper-schema'

import { equity, freeMargin, levelsValid } from './paper'
import type { Prices } from './paper'

const RISK_DIGITS = 3

export const roundSize = (raw: number, digits: number): number | undefined => {
	if (!(raw > 0) || !Number.isFinite(raw)) return undefined
	const exponent = Math.floor(Math.log10(raw)) - (digits - 1)
	const step = 10 ** exponent
	const decimals = Math.min(100, Math.max(0, -exponent))
	return Number((Math.floor(raw / step) * step).toFixed(decimals))
}

export type RiskSize = { qty: number; capped: boolean }

export const riskQuantity = (
	account: PaperAccount,
	prices: Prices,
	plan: { entry: number; stop: number },
	percent: number,
): RiskSize | undefined => {
	const { entry, stop } = plan
	if (!(entry > 0) || !(stop > 0) || entry === stop) return undefined
	const { commission, leverage } = account.settings
	const lossPerUnit = Math.abs(entry - stop) + commission * (entry + stop)
	const wanted = (equity(account, prices) * percent) / 100 / lossPerUnit
	const affordable = freeMargin(account, prices) / (entry / leverage + commission * entry)
	const qty = roundSize(Math.min(wanted, affordable), RISK_DIGITS)
	return qty === undefined ? undefined : { qty, capped: affordable < wanted }
}

export type Outcome = {
	loss?: number
	lossPercent?: number
	lossFees?: number
	gain?: number
	ratio?: number
}

export const outcomeOf = (
	account: PaperAccount,
	prices: Prices,
	plan: { entry: number; qty: number; stop?: number | undefined; target?: number | undefined },
): Outcome => {
	const { entry, qty, stop, target } = plan
	const { commission } = account.settings
	const fees = (exit: number) => commission * qty * (entry + exit)
	const total = equity(account, prices)
	const loss = stop === undefined ? undefined : Math.abs(entry - stop) * qty + fees(stop)
	const gain = target === undefined ? undefined : Math.abs(target - entry) * qty - fees(target)
	return {
		...(loss === undefined || stop === undefined ? {} : { loss, lossFees: fees(stop) }),
		...(loss === undefined || !(total > 0) ? {} : { lossPercent: (loss / total) * 100 }),
		...(gain === undefined ? {} : { gain }),
		...(loss === undefined || gain === undefined || !(loss > 0) ? {} : { ratio: gain / loss }),
	}
}

export const allowedSides = (
	entry: number | undefined,
	stop: number | undefined,
	target: number | undefined,
): Record<Side, boolean> =>
	entry === undefined
		? { buy: true, sell: true }
		: {
				buy: levelsValid('buy', entry, stop, target),
				sell: levelsValid('sell', entry, stop, target),
			}
