import { backtest, DEFAULT_STRATEGY } from '@nkedge/script'
import type {
	Analysis,
	BacktestResult,
	DrawItem,
	MarkOutput,
	Output,
	StrategySettings,
	Value,
} from '@nkedge/script'

import type { Bar } from './bar'
import { NO_EXECUTIONS } from './live-ticks'
import type { Executions } from './live-ticks'
import { missingShapes } from './shape-feeds'
import { runSymbol } from './script-symbol'
import type { ScriptSymbol } from './script-symbol'
import { NO_FRAMES } from './frames'
import type { FrameSet } from './frames'
import { feedRows } from './feed-store'
import type { FeedSet } from './feed-store'
import { buildRenderModels } from './render-model'
import { logLines, toCandles } from './run-script'
import type { ScriptRun } from './run-script'

export type StrategyRun = ScriptRun & { result: BacktestResult | undefined }

export type TradeColors = { win: number; loss: number }

const MAX_LINES = 500
const OVERLAY_BASE = 100_000

const entryMarks = (
	result: BacktestResult,
	side: 'long' | 'short',
	id: number,
	{ win, loss }: TradeColors,
): MarkOutput => {
	const long = side === 'long'
	const entries = [...result.trades, ...result.openTrades].filter((trade) => trade.side === side)
	return {
		kind: 'mark',
		id,
		title: long ? 'Long' : 'Short',
		shape: long ? 'arrowUp' : 'arrowDown',
		place: long ? 'below' : 'above',
		color: long ? win : loss,
		textColor: long ? win : loss,
		text: '',
		size: 'normal',
		bars: entries.map((trade) => trade.entryBar),
		colors: [],
	}
}

const exitMarks = (result: BacktestResult, id: number, { win, loss }: TradeColors): MarkOutput => ({
	kind: 'mark',
	id,
	title: 'Exit',
	shape: 'circle',
	place: 'above',
	color: win,
	textColor: win,
	text: '',
	size: 'tiny',
	bars: result.trades.map((trade) => trade.exitBar),
	colors: result.trades.map((trade) => (trade.pnl >= 0 ? win : loss)),
})

const tradeLines = (result: BacktestResult, id: number, { win, loss }: TradeColors): Output => {
	const items: DrawItem[] = result.trades.slice(-MAX_LINES).map((trade) => ({
		bar: trade.exitBar,
		x1: trade.entryTime,
		y1: trade.entryPrice,
		x2: trade.exitTime,
		y2: trade.exitPrice,
		color: trade.pnl >= 0 ? win : loss,
		fill: undefined,
		text: '',
	}))
	return {
		kind: 'draw',
		id,
		title: 'Trades',
		shape: 'line',
		color: win,
		fill: 0,
		border: 0,
		detail: false,
		width: 1,
		style: 'dashed',
		extend: 'none',
		arrow: 'none',
		size: 'normal',
		place: 'right',
		corner: 'topRight',
		closed: false,
		items,
	}
}

const orderLines = (
	result: BacktestResult,
	bars: readonly Bar[],
	step: number,
	id: number,
	{ win, loss }: TradeColors,
): Output => {
	const last = bars.at(-1)
	const items: DrawItem[] = []
	for (const order of result.pending) {
		const from = bars[order.bar]
		if (!last || !from || order.action !== 'enter') continue
		for (const price of [order.limit, order.trigger]) {
			if (!Number.isFinite(price)) continue
			items.push({
				bar: bars.length - 1,
				x1: from.time * 1000,
				y1: price,
				x2: (last.time + step) * 1000,
				y2: price,
				color: order.side === 'long' ? win : loss,
				fill: undefined,
				text: '',
			})
		}
	}
	return {
		kind: 'draw',
		id,
		title: 'Orders',
		shape: 'line',
		color: win,
		fill: 0,
		border: 0,
		detail: false,
		width: 1,
		style: 'dotted',
		extend: 'none',
		arrow: 'none',
		size: 'normal',
		place: 'right',
		corner: 'topRight',
		closed: false,
		items,
	}
}

export const tradeOutputs = (
	result: BacktestResult,
	colors: TradeColors,
	bars: readonly Bar[] = [],
	step = 0,
): Output[] => [
	tradeLines(result, OVERLAY_BASE, colors),
	entryMarks(result, 'long', OVERLAY_BASE + 1, colors),
	entryMarks(result, 'short', OVERLAY_BASE + 2, colors),
	exitMarks(result, OVERLAY_BASE + 3, colors),
	orderLines(result, bars, step, OVERLAY_BASE + 4, colors),
]

export const strategySettings = (
	analysis: Analysis,
	overrides: Partial<StrategySettings> = {},
): StrategySettings => ({ ...DEFAULT_STRATEGY, ...analysis.script.strategy, ...overrides })

export const executeStrategy = (
	analysis: Analysis,
	bars: readonly Bar[],
	step: number,
	params: Readonly<Record<string, Value>>,
	symbol: ScriptSymbol,
	colors: TradeColors,
	properties: Partial<StrategySettings> = {},
	frames: FrameSet = NO_FRAMES,
	feeds: FeedSet = feedRows(),
	executions: Executions = NO_EXECUTIONS,
): StrategyRun => {
	if (bars.length === 0) return { models: [], error: undefined, alerts: 0, result: undefined }
	const attempt = (given: FeedSet) =>
		backtest(analysis, toCandles(bars), {
			params,
			frames,
			strategy: properties,
			liveLastBar: true,
			feeds: given,
			executions,
			symbol: runSymbol(symbol, step, bars),
		})
	let { run, backtest: result } = attempt(feeds)
	const shapes = missingShapes(run.feeds, feeds, bars, step)
	if (shapes) ({ run, backtest: result } = attempt({ ...feeds, ...shapes }))
	return {
		models: buildRenderModels(
			[...run.outputs, ...tradeOutputs(result, colors, bars, step)],
			bars.map((bar) => bar.time),
			step,
		),
		error: run.error,
		alerts: run.alerts.length,
		traces: logLines(run.traces, bars),
		feeds: run.feeds,
		result,
	}
}
