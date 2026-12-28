import type { IndicatorChoice } from '#/notifications'

import { timeToLogical } from '../drawings/time-axis'
import type { Anchors } from '../state/workbench-state'

import type { Bar } from './bar'
import type { DrawItemModel, DrawModel } from './render-model'

const PREFIX = 'drawing:'
const MARK = '# drawing '
const MOST_EDGES = 40
const DAY = 86_400
const SATURDAY = 2 * DAY

type Edge = { name: string; price: number; slope: number }

type Shown = {
	drawing: { id: string; anchors: Anchors }
	name: string
	models: readonly DrawModel[]
}

export type DrawingScene = {
	bars: readonly Bar[]
	step: number
	logScale: boolean
	price: 'bid' | 'ask' | 'mid'
	names: {
		price: string
		hint: string
		top: (name: string) => string
		bottom: (name: string) => string
	}
}

export const drawingKey = (id: string): string => `${PREFIX}${id}`

export const drawingOfAlert = (scriptId: string): string | undefined =>
	scriptId.startsWith(PREFIX) ? scriptId.slice(PREFIX.length) : undefined

const markOf = (anchors: Anchors, logScale: boolean): string =>
	`${MARK}${JSON.stringify([logScale, anchors])}`

export const followsDrawing = (script: string, anchors: Anchors, logScale: boolean): boolean =>
	script.split('\n').includes(markOf(anchors, logScale))

const lineEdge = (
	name: string,
	item: DrawItemModel,
	{ bars, step, logScale }: DrawingScene,
): Edge | undefined => {
	const axis = { times: bars.map((bar) => bar.time), step }
	const from = timeToLogical(axis, item.time1)
	const to = timeToLogical(axis, item.time2)
	if (from === undefined || to === undefined || from === to) return undefined
	if (logScale && (item.price1 <= 0 || item.price2 <= 0)) return undefined
	const start = logScale ? Math.log(item.price1) : item.price1
	const end = logScale ? Math.log(item.price2) : item.price2
	const slope = (end - start) / (to - from)
	const now = start + slope * (bars.length - 1 - from)
	const price = logScale ? Math.exp(now) : now
	return Number.isFinite(price) && Number.isFinite(slope) ? { name, price, slope } : undefined
}

const edgesOf = (models: readonly DrawModel[], scene: DrawingScene): Edge[] => {
	const edges = models.flatMap((model) =>
		model.items.flatMap((item): (Edge | undefined)[] => {
			if (model.shape === 'line') return [lineEdge(model.title, item, scene)]
			if (model.shape !== 'box') return []
			const top = Math.max(item.price1, item.price2)
			const bottom = Math.min(item.price1, item.price2)
			return [
				{ name: scene.names.top(model.title), price: top, slope: 0 },
				{ name: scene.names.bottom(model.title), price: bottom, slope: 0 },
			]
		}),
	)
	const seen = new Map<string, number>()
	return edges
		.filter((edge): edge is Edge => edge !== undefined && Number.isFinite(edge.price))
		.slice(0, MOST_EDGES)
		.map((edge) => {
			const count = (seen.get(edge.name) ?? 0) + 1
			seen.set(edge.name, count)
			return count === 1 ? edge : { ...edge, name: `${edge.name} ${String(count)}` }
		})
}

const numeral = (value: number): string => {
	const text = value.toFixed(12)
	return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '.0') : text
}

const tradesWeekends = (bars: readonly Bar[]): boolean =>
	bars.some((bar) => new Date(bar.time * 1000).getUTCDay() === 6)

export const drawingChoice = (
	{ drawing, name, models }: Shown,
	scene: DrawingScene,
): IndicatorChoice | undefined => {
	const last = scene.bars.at(-1)?.time
	const edges = edgesOf(models, scene)
	const [first] = edges
	if (last === undefined || !first) return undefined
	const { step, logScale, names, price } = scene
	const pause = tradesWeekends(scene.bars) ? 0 : 2 * DAY
	const week = `${String(7 * DAY)}.0`
	const weekOf = (moment: string) => `floor((${moment} - ${String(SATURDAY)}) / ${week})`
	const levels = edges.map((edge, at) => {
		const level = numeral(edge.price)
		const slope = numeral(edge.slope)
		const value =
			edge.slope === 0
				? `${level} + 0.0 * close`
				: logScale
					? `${level} * exp(${slope} * travel)`
					: `${level} + ${slope} * travel`
		return { name: edge.name, code: `edge${String(at)}`, value }
	})
	const script = `indicator("${name.replaceAll(/["\\\n]/g, ' ')}", overlay=True)

${markOf(drawing.anchors, logScale)}
now = time / 1000.0
counted = barsSince(time <= ${String(last * 1000)})
weekends = ${weekOf('now')} - ${weekOf(String(last))}
estimated = (now - ${String(last)} - weekends * ${String(pause)}) / frame.seconds
travel = (counted ?? estimated if now > ${String(last)} else estimated) * frame.seconds / ${String(step)}.0

${levels.map(({ code, value }) => `${code} = ${value}`).join('\n')}

${levels.map(({ code }, at) => `show ${code} as "${String(at + 1)}"`).join('\n')}
`
	return {
		key: drawingKey(drawing.id),
		name,
		titles: [],
		hint: names.hint,
		lines: {
			lines: [{ name: names.price, code: 'close' }],
			targets: levels.map((level) => ({ name: level.name, code: level.code })),
			against: levels[0]?.code ?? '',
			value: '',
		},
		condition: {
			kind: 'indicator',
			scriptId: drawingKey(drawing.id),
			scriptName: name,
			script,
			libraries: {},
			source: 'alerts',
			params: {},
			price,
		},
	}
}
