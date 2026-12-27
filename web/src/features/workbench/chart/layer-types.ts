import type { Bar } from '../engine/bar'

import type { LegendEntry } from './indicator-group'

export type ScaleMode = 'normal' | 'log' | 'percent' | 'indexed'

export type ScaleOptions = { auto: boolean; invert: boolean }

export type CursorMode =
	'cross' | 'horizontal' | 'vertical' | 'dot' | 'arrow' | 'demonstration' | 'magic' | 'eraser'

export type ChartType =
	| 'candles'
	| 'hollow'
	| 'bars'
	| 'heikin'
	| 'renko'
	| 'linebreak'
	| 'range'
	| 'kagi'
	| 'pointfigure'
	| 'line'
	| 'markers'
	| 'stepline'
	| 'area'
	| 'baseline'
	| 'columns'
	| 'highlow'

export type CrosshairSnapshot = {
	time: number | undefined
	bar: Bar | undefined
	indicators: { instanceId: string; pane: number; entries: LegendEntry[] }[]
}

export type PriceHover = { y: number; price: number; axisWidth: number }

export type ChartSpot = {
	x: number
	y: number
	price: number
	time: number
	index: number
	drawing: string | undefined
}

export type PriceMarker = { price: number; title: string }

export type CompareInput = {
	id: string
	symbol: string
	color: string
	points: { time: number; value: number }[]
}

export type PriceLevel = {
	kind: 'prevClose' | 'bid' | 'ask' | 'high' | 'low'
	price: number
	title: string
}

export type Gutter = { right: number; bottom: number }

export type CursorPoint = { x: number; y: number; pane: number; top?: number; bottom?: number }
