import type { Qualification, SignalSettings } from '../api/signals-api'

export type CheckKey = 'trades' | 'profit' | 'periods' | 'drop' | 'luck'

export type TestCheck = { key: CheckKey; passed: boolean; value: number | null; needed: number }

const GATES = [
	{ key: 'trades', reason: 'too_few_trades' },
	{ key: 'profit', reason: 'low_profit_factor' },
	{ key: 'periods', reason: 'unstable_folds' },
	{ key: 'drop', reason: 'deep_drawdown' },
] as const

type Gates = Pick<
	SignalSettings,
	'minTrades' | 'minProfitFactor' | 'minProfitableFoldShare' | 'maxDrawdownPercent'
>

export const testChecks = (result: Qualification, rules: Gates): TestCheck[] => {
	const readings = {
		trades: { value: result.trades, needed: rules.minTrades },
		profit: { value: result.profitFactor, needed: rules.minProfitFactor },
		periods: { value: result.profitableFoldShare, needed: rules.minProfitableFoldShare },
		drop: { value: result.maxDrawdownPercent, needed: rules.maxDrawdownPercent },
	}
	return [
		...GATES.map(({ key, reason }) => ({
			key,
			passed: !result.reasons.includes(reason),
			...readings[key],
		})),
		{
			key: 'luck',
			passed: result.certainty >= result.requiredCertainty,
			value: result.certainty,
			needed: result.requiredCertainty,
		},
	]
}
