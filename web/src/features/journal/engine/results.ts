import type { ResultRow } from '../api/journal-api'

export type ResultStats = {
	trades: number
	wins: number
	losses: number
	winRate: number
	winRange: [number, number]
	net: number
	fees: number
	averageWin: number
	averageLoss: number
	expectancy: number
	expectancyRange: [number, number] | undefined
	averageR: number | undefined
	profitFactor: number | undefined
	bestStreak: number
	worstStreak: number
	maxDrawdown: number
	maxDrawdownPercent: number
	heldMs: number
}

export type CurvePoint = { at: string; id: string; balance: number; drawdown: number }

const Z = 1.96

export const winRange = (wins: number, total: number): [number, number] => {
	if (total === 0) return [0, 1]
	const share = wins / total
	const scale = 1 + Z ** 2 / total
	const middle = (share + Z ** 2 / (2 * total)) / scale
	const reach = (Z * Math.sqrt((share * (1 - share)) / total + Z ** 2 / (4 * total ** 2))) / scale
	return [Math.max(0, middle - reach), Math.min(1, middle + reach)]
}

export const balanceCurve = (rows: readonly ResultRow[], start: number): CurvePoint[] => {
	let balance = start
	let peak = start
	return rows.map((row) => {
		balance += row.result
		peak = Math.max(peak, balance)
		return { at: row.exitAt, id: row.id, balance, drawdown: peak - balance }
	})
}

const streaks = (rows: readonly ResultRow[]): { best: number; worst: number } => {
	let best = 0
	let worst = 0
	let run = 0
	for (const { result } of rows) {
		if (result > 0) run = run > 0 ? run + 1 : 1
		else if (result < 0) run = run < 0 ? run - 1 : -1
		else run = 0
		best = Math.max(best, run)
		worst = Math.max(worst, -run)
	}
	return { best, worst }
}

const meanRange = (values: readonly number[], mean: number): [number, number] | undefined => {
	if (values.length < 2) return undefined
	const variance =
		values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
	const reach = Z * Math.sqrt(variance / values.length)
	return [mean - reach, mean + reach]
}

const sum = (list: readonly number[]): number => list.reduce((total, value) => total + value, 0)

const mean = (list: readonly number[]): number => (list.length === 0 ? 0 : sum(list) / list.length)

export const statsOf = (rows: readonly ResultRow[], start: number): ResultStats => {
	const values = rows.map((row) => row.result)
	const gains = values.filter((value) => value > 0)
	const losses = values.filter((value) => value < 0)
	const multiples = rows.flatMap((row) =>
		row.riskMoney === null || row.riskMoney <= 0 ? [] : [row.result / row.riskMoney],
	)
	const curve = balanceCurve(rows, start)
	const { best, worst } = streaks(rows)
	const expectancy = mean(values)
	const lost = -sum(losses)
	return {
		trades: rows.length,
		wins: gains.length,
		losses: losses.length,
		winRate: rows.length === 0 ? 0 : gains.length / rows.length,
		winRange: winRange(gains.length, rows.length),
		net: sum(values),
		fees: sum(rows.map((row) => row.fees)),
		averageWin: mean(gains),
		averageLoss: mean(losses),
		expectancy,
		expectancyRange: meanRange(values, expectancy),
		averageR: multiples.length === 0 ? undefined : mean(multiples),
		profitFactor: lost > 0 ? sum(gains) / lost : undefined,
		bestStreak: best,
		worstStreak: worst,
		maxDrawdown: Math.max(0, ...curve.map((point) => point.drawdown)),
		maxDrawdownPercent: Math.max(
			0,
			...curve.map(({ balance, drawdown }) =>
				balance + drawdown > 0 ? (drawdown / (balance + drawdown)) * 100 : 0,
			),
		),
		heldMs: mean(rows.map((row) => Date.parse(row.exitAt) - Date.parse(row.entryAt))),
	}
}

export type Verdict = 'few' | 'unclear' | 'winning' | 'losing'

export const verdictOf = (stats: ResultStats, minTrades: number): Verdict => {
	if (stats.trades < minTrades || !stats.expectancyRange) return 'few'
	const [low, high] = stats.expectancyRange
	if (low > 0) return 'winning'
	return high < 0 ? 'losing' : 'unclear'
}

export const BREAKDOWNS = ['market', 'origin', 'tag', 'side', 'weekday', 'hour'] as const
export type Breakdown = (typeof BREAKDOWNS)[number]

export type GroupRow = { key: string; trades: number; wins: number; net: number }

const WEEKDAYS = ['1', '2', '3', '4', '5', '6', '0']
const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour))

const originOf = (row: ResultRow): string =>
	row.source === 'signal' ? `signal:${row.model ?? ''}` : row.source

const keysOf = (row: ResultRow, by: Breakdown): string[] => {
	const opened = new Date(row.entryAt)
	if (by === 'market') return [row.symbol]
	if (by === 'origin') return [originOf(row)]
	if (by === 'tag') return row.tags.length === 0 ? [''] : row.tags
	if (by === 'side') return [row.side]
	return [String(by === 'weekday' ? opened.getDay() : opened.getHours())]
}

export const breakdown = (rows: readonly ResultRow[], by: Breakdown): GroupRow[] => {
	const groups = new Map<string, GroupRow>()
	for (const row of rows) {
		for (const key of keysOf(row, by)) {
			const group = groups.get(key) ?? { key, trades: 0, wins: 0, net: 0 }
			group.trades += 1
			group.wins += row.result > 0 ? 1 : 0
			group.net += row.result
			groups.set(key, group)
		}
	}
	const order = by === 'weekday' ? WEEKDAYS : by === 'hour' ? HOURS : undefined
	return order
		? order.flatMap((key) => groups.get(key) ?? [])
		: [...groups.values()].toSorted((a, b) => b.net - a.net)
}

export type OwnVersusSignals = { own: ResultRow[]; signals: ResultRow[] }

export const ownVersusSignals = (rows: readonly ResultRow[]): OwnVersusSignals => ({
	own: rows.filter((row) => row.source !== 'signal'),
	signals: rows.filter((row) => row.source === 'signal'),
})

export type DayCell = { day: string; net: number; trades: number; inMonth: boolean }

export const dayKey = (date: Date): string =>
	[
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, '0'),
		String(date.getDate()).padStart(2, '0'),
	].join('-')

export const monthCells = (rows: readonly ResultRow[], month: Date): DayCell[] => {
	const days = new Map<string, { net: number; trades: number }>()
	for (const row of rows) {
		const key = dayKey(new Date(row.exitAt))
		const day = days.get(key) ?? { net: 0, trades: 0 }
		days.set(key, { net: day.net + row.result, trades: day.trades + 1 })
	}
	const first = new Date(month.getFullYear(), month.getMonth(), 1)
	const offset = (first.getDay() + 6) % 7
	const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
	const count = Math.ceil((offset + length) / 7) * 7
	return Array.from({ length: count }, (_, index) => {
		const date = new Date(first.getFullYear(), first.getMonth(), 1 - offset + index)
		const day = dayKey(date)
		return {
			day,
			inMonth: date.getMonth() === first.getMonth(),
			...(days.get(day) ?? { net: 0, trades: 0 }),
		}
	})
}
