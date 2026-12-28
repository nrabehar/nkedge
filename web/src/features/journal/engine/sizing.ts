import type { JournalSettings, Side, TradeContext } from '../api/journal-api'

export type TradePlan = {
	side: Side
	entry: number | undefined
	stop: number | undefined
	target: number | undefined
	size: number | undefined
	contractSize: number
	rate: number | null
}

export type PlanMoney = {
	risk: number | undefined
	gain: number | undefined
	reward: number | undefined
	riskPercent: number | undefined
}

export const directionOf = (side: Side): 1 | -1 => (side === 'long' ? 1 : -1)

const move = (plan: TradePlan, level: number | undefined): number | undefined =>
	plan.entry === undefined || level === undefined
		? undefined
		: (level - plan.entry) * directionOf(plan.side)

const money = (plan: TradePlan, distance: number | undefined): number | undefined =>
	distance === undefined || plan.size === undefined || plan.rate === null
		? undefined
		: distance * plan.size * plan.contractSize * plan.rate

export const roundDown = (value: number, digits = 3): number => {
	if (!(value > 0) || !Number.isFinite(value)) return 0
	const exponent = Math.floor(Math.log10(value)) - digits + 1
	const step = 10 ** Math.abs(exponent)
	const rounded =
		exponent >= 0
			? Math.floor(value / step + 1e-9) * step
			: Math.floor(value * step + 1e-9) / step
	return Number(rounded.toFixed(Math.max(0, -exponent)))
}

export const sizeForRisk = (
	plan: Omit<TradePlan, 'size'>,
	balance: number,
	riskPercent: number,
): number | undefined => {
	const distance = move({ ...plan, size: undefined }, plan.stop)
	if (distance === undefined || distance >= 0 || plan.rate === null || balance <= 0) {
		return undefined
	}
	const size =
		(balance * riskPercent) / 100 / (Math.abs(distance) * plan.contractSize * plan.rate)
	const rounded = roundDown(size)
	return rounded > 0 ? rounded : undefined
}

export const planMoney = (plan: TradePlan, balance: number): PlanMoney => {
	const loss = money(plan, move(plan, plan.stop))
	const gain = money(plan, move(plan, plan.target))
	const risk = loss !== undefined && loss < 0 ? -loss : undefined
	const stopMove = move(plan, plan.stop)
	const targetMove = move(plan, plan.target)
	return {
		risk,
		gain: gain !== undefined && gain > 0 ? gain : undefined,
		reward:
			stopMove !== undefined && targetMove !== undefined && stopMove < 0 && targetMove > 0
				? targetMove / -stopMove
				: undefined,
		riskPercent: risk !== undefined && balance > 0 ? (risk / balance) * 100 : undefined,
	}
}

export type LevelProblem = 'stop' | 'target'

export const levelProblems = (plan: TradePlan): LevelProblem[] => {
	const stop = move(plan, plan.stop)
	const target = move(plan, plan.target)
	return [
		...(stop !== undefined && stop >= 0 ? (['stop'] as const) : []),
		...(target !== undefined && target <= 0 ? (['target'] as const) : []),
	]
}

export type RiskWarning =
	| { kind: 'no_stop' }
	| { kind: 'no_rate' }
	| { kind: 'trade_risk'; percent: number; limit: number }
	| { kind: 'day_loss'; percent: number; limit: number }
	| { kind: 'day_loss_next'; percent: number; limit: number }
	| { kind: 'open_risk'; percent: number; limit: number }
	| { kind: 'unlimited'; count: number }
	| { kind: 'same_bet'; symbols: string[]; limit: number }
	| { kind: 'economy' }
	| { kind: 'release'; title: string; at: string }

export const sameBets = (
	context: Pick<TradeContext, 'others'>,
	side: Side,
	settings: Pick<JournalSettings, 'sameBetAt'>,
): string[] =>
	context.others
		.filter(
			(other) =>
				other.correlation !== null &&
				other.correlation * directionOf(other.side) * directionOf(side) >=
					settings.sameBetAt,
		)
		.map((other) => other.symbol)

export const riskWarnings = (plan: TradePlan, context: TradeContext): RiskWarning[] => {
	const { settings, balance } = context
	const { riskPercent } = planMoney(plan, balance)
	const share = (value: number): number => (balance > 0 ? (value / balance) * 100 : 0)
	const lost = share(Math.max(0, -context.dayResult))
	const open = share(context.others.reduce((sum, other) => sum + (other.risk ?? 0), 0))
	const unlimited = context.others.filter((other) => other.risk === null).length
	const same = sameBets(context, plan.side, settings)
	const push = (context.economyScore ?? 0) * directionOf(plan.side)
	const [release] = context.releases
	const warnings: RiskWarning[] = []
	if (plan.stop === undefined) warnings.push({ kind: 'no_stop' })
	if (plan.rate === null) warnings.push({ kind: 'no_rate' })
	if (riskPercent !== undefined && riskPercent > settings.maxRiskPercent + 1e-6) {
		warnings.push({ kind: 'trade_risk', percent: riskPercent, limit: settings.maxRiskPercent })
	}
	if (lost >= settings.maxDailyLossPercent) {
		warnings.push({ kind: 'day_loss', percent: lost, limit: settings.maxDailyLossPercent })
	} else if (lost > 0 && lost + (riskPercent ?? 0) > settings.maxDailyLossPercent) {
		warnings.push({
			kind: 'day_loss_next',
			percent: lost + (riskPercent ?? 0),
			limit: settings.maxDailyLossPercent,
		})
	}
	if (open + (riskPercent ?? 0) > settings.maxOpenRiskPercent + 1e-6) {
		warnings.push({
			kind: 'open_risk',
			percent: open + (riskPercent ?? 0),
			limit: settings.maxOpenRiskPercent,
		})
	}
	if (unlimited > 0) warnings.push({ kind: 'unlimited', count: unlimited })
	if (same.length >= settings.maxSameBet) {
		warnings.push({ kind: 'same_bet', symbols: [...new Set(same)], limit: settings.maxSameBet })
	}
	if (push <= -settings.economyAt) warnings.push({ kind: 'economy' })
	if (release) warnings.push({ kind: 'release', title: release.title, at: release.scheduledAt })
	return warnings
}
