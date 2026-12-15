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
import { priceDigits } from './format'
import { NO_FRAMES } from './frames'
import type { FrameSet } from './frames'
import { buildRenderModels } from './render-model'
import { toCandles } from './run-script'
import type { ScriptRun } from './run-script'

export type StrategyRun = ScriptRun & { result: BacktestResult | undefined }

const WIN = 0x26a69aff
const LOSS = 0xef5350ff
const MAX_LINES = 500
const OVERLAY_BASE = 100_000

const entryMarks = (result: BacktestResult, side: 'long' | 'short', id: number): MarkOutput => {
	const long = side === 'long'
	const entries = [...result.trades, ...result.openTrades].filter((trade) => trade.side === side)
	return {
		kind: 'mark',
		id,
		title: long ? 'Long' : 'Short',
		shape: long ? 'arrowUp' : 'arrowDown',
		place: long ? 'below' : 'above',
		color: long ? WIN : LOSS,
		textColor: long ? WIN : LOSS,
		text: '',
		size: 'normal',
		bars: entries.map((trade) => trade.entryBar),
		colors: [],
	}
}

const exitMarks = (result: BacktestResult, id: number): MarkOutput => ({
	kind: 'mark',
	id,
	title: 'Exit',
	shape: 'circle',
	place: 'above',
	color: WIN,
	textColor: WIN,
	text: '',
	size: 'tiny',
	bars: result.trades.map((trade) => trade.exitBar),
	colors: result.trades.map((trade) => (trade.pnl >= 0 ? WIN : LOSS)),
})

const tradeLines = (result: BacktestResult, id: number): Output => {
	const items: DrawItem[] = result.trades.slice(-MAX_LINES).map((trade) => ({
		bar: trade.exitBar,
		x1: trade.entryTime,
		y1: trade.entryPrice,
		x2: trade.exitTime,
		y2: trade.exitPrice,
		color: trade.pnl >= 0 ? WIN : LOSS,
		fill: undefined,
		text: '',
	}))
	return {
		kind: 'draw',
		id,
		title: 'Trades',
		shape: 'line',
		color: WIN,
		fill: 0,
		width: 1,
		style: 'dashed',
		extend: 'none',
		size: 'normal',
		place: 'right',
		items,
	}
}

export const tradeOutputs = (result: BacktestResult): Output[] => [
	tradeLines(result, OVERLAY_BASE),
	entryMarks(result, 'long', OVERLAY_BASE + 1),
	entryMarks(result, 'short', OVERLAY_BASE + 2),
	exitMarks(result, OVERLAY_BASE + 3),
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
	ticker: string,
	properties: Partial<StrategySettings> = {},
	frames: FrameSet = NO_FRAMES,
): StrategyRun => {
	if (bars.length === 0) return { models: [], error: undefined, alerts: 0, result: undefined }
	const { run, backtest: result } = backtest(analysis, toCandles(bars), {
		params,
		frames,
		strategy: properties,
		liveLastBar: true,
		symbol: {
			ticker,
			timeframeSeconds: step,
			mintick: 10 ** -priceDigits(bars.at(-1)?.close),
		},
	})
	return {
		models: buildRenderModels(
			[...run.outputs, ...tradeOutputs(result)],
			bars.map((bar) => bar.time),
			step,
		),
		error: run.error,
		alerts: run.alerts.length,
		result,
	}
}
