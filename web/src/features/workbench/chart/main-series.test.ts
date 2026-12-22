import { describe, expect, it } from 'vitest'

import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../engine/bar'

import { DEFAULT_CANDLE_STYLE, mainSeriesData } from './main-series'

const colors: ChartColors = {
	bodyUp: '#0f0',
	bodyDown: '#f00',
	borderUp: '#0e0',
	borderDown: '#e00',
	wickUp: '#0d0',
	wickDown: '#d00',
	background: '#000',
	grid: '#111',
	text: '#fff',
}

const bar = (time: number, open: number, close: number): Bar => ({
	time,
	open,
	high: Math.max(open, close) + 1,
	low: Math.min(open, close) - 1,
	close,
	volume: 1,
})

const bars = [bar(1, 10, 12), bar(2, 13, 11.5), bar(3, 12, 11.8)]

describe('mainSeriesData candles', () => {
	it('leaves points untinted by default', () => {
		const data = mainSeriesData('candles', bars, colors)
		expect(data[1]).not.toHaveProperty('color')
	})

	it('paints the bars a script asks for', () => {
		const paints = new Map([[bars[1]?.time ?? 0, '#ff0000']])
		const data = mainSeriesData('candles', bars, colors, DEFAULT_CANDLE_STYLE, paints)
		expect(data[1]).toMatchObject({
			color: '#ff0000',
			borderColor: '#ff0000',
			wickColor: '#ff0000',
		})
		expect(data[0]).not.toHaveProperty('color')
		const line = mainSeriesData('line', bars, colors, DEFAULT_CANDLE_STYLE, paints)
		expect(line[1]).toMatchObject({ value: 11.5, color: '#ff0000' })
	})

	it('colors by the previous close when asked', () => {
		const style = { ...DEFAULT_CANDLE_STYLE, byPrevClose: true }
		const data = mainSeriesData('candles', bars, colors, style)
		expect(data[0]).toMatchObject({ color: colors.bodyUp, wickColor: colors.wickUp })
		expect(data[1]).toMatchObject({ color: colors.bodyDown, borderColor: colors.borderDown })
		expect(data[2]).toMatchObject({ color: colors.bodyUp })
	})

	it('hides the body with a transparent color', () => {
		const style = { ...DEFAULT_CANDLE_STYLE, byPrevClose: true, body: false }
		const data = mainSeriesData('candles', bars, colors, style)
		expect(data[0]).toMatchObject({ color: 'transparent', borderColor: colors.borderUp })
	})

	it('ignores the previous close mode for line charts', () => {
		const style = { ...DEFAULT_CANDLE_STYLE, byPrevClose: true }
		const data = mainSeriesData('line', bars, colors, style)
		expect(data[0]).toEqual({ time: 1, value: 12 })
	})
})
