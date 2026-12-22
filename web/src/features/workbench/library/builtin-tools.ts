import { EXTRA_TOOLS } from './extra-tools'
import { MORE_TOOLS } from './more-tools'
import { STROKE, tool } from './tool-factory'
import type { BuiltinTool, ToolGroup, ToolIcon } from './tool-factory'

export type { BuiltinTool, ToolGroup }

export type ToolbarButton = {
	id: 'lines' | 'fib' | 'patterns' | 'forecast' | 'shapes' | 'text'
	sections: readonly ToolGroup[]
}

export const TOOLBAR_BUTTONS: readonly ToolbarButton[] = [
	{ id: 'lines', sections: ['lines', 'channels', 'pitchforks'] },
	{ id: 'fib', sections: ['fib', 'gann'] },
	{ id: 'patterns', sections: ['patterns', 'waves', 'cycles'] },
	{ id: 'forecast', sections: ['positions', 'measures'] },
	{ id: 'shapes', sections: ['shapes'] },
	{ id: 'text', sections: ['notes'] },
]

const segment = (id: string, name: string, icon: ToolIcon, extend: string): BuiltinTool =>
	tool(
		id,
		name,
		'lines',
		icon,
		`
tool "${name}" { overlay: true }

${STROKE}

anchor a
anchor b

draw line a to b as "${name}" { color: stroke, width: thickness, style: look, extend: ${extend} }
`,
	)

const flat = (id: string, name: string, icon: ToolIcon, extend: string): BuiltinTool =>
	tool(
		id,
		name,
		'lines',
		icon,
		`
tool "${name}" { overlay: true }

${STROKE}

anchor a

let (t, p) = a

draw line (t, p) to (t + frame.seconds * 1000, p) as "${name}" { color: stroke, width: thickness, style: look, extend: ${extend} }
`,
	)

const LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]

const fibonacci = (): string => {
	const lines = LEVELS.map((level, index) => {
		const price = `pb + (pa - pb) * ${String(level)}`
		const color = index === 0 || index === LEVELS.length - 1 ? 'edge' : 'stroke'
		return `draw line (ta, ${price}) to (tb, ${price}) as "${String(level)}" { color: ${color}, width: thickness, style: look, extend: reach }
draw note (if tb > ta { tb } else { ta }, ${price}) { text: "${String(level)} (" + fmtPrice(${price}) + ")", color: ${color}, place: right, size: small }`
	})
	return `
tool "Fib retracement" { overlay: true }

param stroke: color = #787B86 { label: "Levels color" }
param edge: color = #2962FF { label: "Edge color" }
param thickness: int = 1 { label: "Width", min: 1, max: 8 }
param look = "solid" { label: "Style", options: ["solid", "dashed", "dotted"] }
param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

draw line a to b as "Trend" { color: stroke, width: 1, style: dashed }
${lines.join('\n')}
`
}

const EXTENSION_LEVELS = [0, 0.618, 1, 1.272, 1.618, 2, 2.618]

const fibonacciExtension = (): string => {
	const lines = EXTENSION_LEVELS.map((level, index) => {
		const price = `pc + (pb - pa) * ${String(level)}`
		const color = index === 0 || index === EXTENSION_LEVELS.length - 1 ? 'edge' : 'stroke'
		return `draw line (tc, ${price}) to (tc + span, ${price}) as "${String(level)}" { color: ${color}, width: thickness, style: look, extend: reach }
draw note (tc + span, ${price}) { text: "${String(level)} (" + fmtPrice(${price}) + ")", color: ${color}, place: right, size: small }`
	})
	return `
tool "Fib extension" { overlay: true }

param stroke: color = #787B86 { label: "Levels color" }
param edge: color = #2962FF { label: "Edge color" }
param thickness: int = 1 { label: "Width", min: 1, max: 8 }
param look = "solid" { label: "Style", options: ["solid", "dashed", "dotted"] }
param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

let span = max(abs(tb - ta), frame.seconds * 1000)

draw line a to b as "Base" { color: edge, width: 1, style: dashed }
draw line b to c as "Retracement" { color: edge, width: 1, style: dashed }
${lines.join('\n')}
`
}

const position = (id: string, name: string, icon: ToolIcon, direction: 1 | -1): BuiltinTool => ({
	...tool(
		id,
		name,
		'positions',
		icon,
		`
tool "${name}" { overlay: true }

param gain: color = #26A69A33 { label: "Profit zone" }
param pain: color = #EF535033 { label: "Loss zone" }
param gainLine: color = #26A69A { label: "Profit border" }
param painLine: color = #EF5350 { label: "Loss border" }
param ink: color = #FFFFFF { label: "Label text" }

anchor entry
anchor target
anchor stop

let (te, pe) = entry
let (tt, pt) = target
let (ts, ps) = stop

let reward = abs(pt - pe)
let risk = abs(pe - ps)

draw box (te, pe) to (tt, pt) as "Profit" { color: gainLine, fill: gain, width: 1 }
draw box (te, pe) to (tt, ps) as "Loss" { color: painLine, fill: pain, width: 1 }
draw line (te, pe) to (tt, pe) as "Entry" { color: gainLine, width: 1, style: dashed }
draw note (tt, pt) { text: "Target " + fmtPrice(reward) + " (" + fmt(reward / pe * 100 ?? 0, "0.00") + "%)", color: ink, fill: gainLine, place: ${direction === 1 ? 'above' : 'below'}, size: small }
draw note (tt, ps) { text: "Stop " + fmtPrice(risk) + " (" + fmt(risk / pe * 100 ?? 0, "0.00") + "%)", color: ink, fill: painLine, place: ${direction === 1 ? 'below' : 'above'}, size: small }
draw note (tt, pe) { text: "R:R " + fmt(reward / risk ?? 0, "0.00"), color: ink, fill: gainLine, place: right, size: small }
`,
	),
	seed: {
		target: { bars: 0.16, price: 0.12 * direction },
		stop: { bars: 0.16, price: -0.06 * direction },
	},
})

export const BUILTIN_TOOLS: readonly BuiltinTool[] = [
	segment('trend', 'Trend line', 'trend', 'none'),
	segment('ray', 'Ray', 'ray', 'right'),
	segment('extended', 'Extended line', 'extended', 'both'),
	flat('horizontal', 'Horizontal line', 'horizontal', 'both'),
	flat('horizontal-ray', 'Horizontal ray', 'horizontalRay', 'right'),
	tool(
		'vertical',
		'Vertical line',
		'lines',
		'vertical',
		`
tool "Vertical line" { overlay: true }

${STROKE}

anchor a

let (t, p) = a

draw line (t, p) to (t, p + symbol.tick) as "Vertical line" { color: stroke, width: thickness, style: look, extend: both }
`,
	),
	tool(
		'channel',
		'Parallel channel',
		'channels',
		'channel',
		`
tool "Parallel channel" { overlay: true }

${STROKE}
param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

let slope = (pb - pa) / (tb - ta) ?? 0
let shift = pc - (pa + slope * (tc - ta))

draw line a to b as "Base" { color: stroke, width: thickness, style: look, extend: reach }
draw line (ta, pa + shift) to (tb, pb + shift) as "Parallel" { color: stroke, width: thickness, style: look, extend: reach }
draw line (ta, pa + shift / 2) to (tb, pb + shift / 2) as "Middle" { color: stroke, width: 1, style: dashed, extend: reach }
`,
	),
	tool(
		'pitchfork',
		'Pitchfork',
		'pitchforks',
		'pitchfork',
		`
tool "Pitchfork" { overlay: true }

${STROKE}

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

let tm = (tb + tc) / 2
let pm = (pb + pc) / 2

draw line (ta, pa) to (tm, pm) as "Median" { color: stroke, width: thickness, style: look, extend: right }
draw line (tb, pb) to (tb + tm - ta, pb + pm - pa) as "Upper" { color: stroke, width: thickness, style: look, extend: right }
draw line (tc, pc) to (tc + tm - ta, pc + pm - pa) as "Lower" { color: stroke, width: thickness, style: look, extend: right }
draw line b to c as "Handle" { color: stroke, width: 1, style: dashed }
`,
	),
	tool('fib', 'Fib retracement', 'fib', 'fib', fibonacci()),
	tool(
		'rectangle',
		'Rectangle',
		'shapes',
		'rectangle',
		`
tool "Rectangle" { overlay: true }

${STROKE}
param tint: color = #2962FF26 { label: "Fill" }
param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }

anchor a
anchor b

draw box a to b as "Rectangle" { color: stroke, fill: tint, width: thickness, style: look, extend: reach }
`,
	),
	tool(
		'cross',
		'Cross line',
		'lines',
		'cross',
		`
tool "Cross line" { overlay: true }

${STROKE}

anchor a

let (t, p) = a

draw line (t, p) to (t + frame.seconds * 1000, p) as "Horizontal" { color: stroke, width: thickness, style: look, extend: both }
draw line (t, p) to (t, p + symbol.tick) as "Vertical" { color: stroke, width: thickness, style: look, extend: both }
`,
	),
	tool('fib-extension', 'Fib extension', 'fib', 'fibExtension', fibonacciExtension()),
	tool(
		'triangle',
		'Triangle',
		'shapes',
		'triangle',
		`
tool "Triangle" { overlay: true }

${STROKE}

anchor a
anchor b
anchor c

draw line a to b as "First side" { color: stroke, width: thickness, style: look }
draw line b to c as "Second side" { color: stroke, width: thickness, style: look }
draw line c to a as "Third side" { color: stroke, width: thickness, style: look }
`,
	),
	tool(
		'price-range',
		'Price range',
		'measures',
		'priceRange',
		`
tool "Price range" { overlay: true }

param up: color = #26A69A { label: "Up color" }
param down: color = #EF5350 { label: "Down color" }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let move = pb - pa
let rise = move >= 0

draw line (ta, pa) to (tb, pa) as "From" { color: if rise { up } else { down }, width: 1, style: dashed }
draw line (ta, pb) to (tb, pb) as "To" { color: if rise { up } else { down }, width: 1, style: dashed }
draw line (tb, pa) to (tb, pb) as "Range" { color: if rise { up } else { down }, width: 2 }
draw note (tb, pb) { text: fmtPrice(move) + " (" + fmt(move / pa * 100 ?? 0, "0.00") + "%)", color: if rise { up } else { down }, place: right, size: small }
`,
	),
	tool(
		'date-range',
		'Date range',
		'measures',
		'dateRange',
		`
tool "Date range" { overlay: true }

param ink: color = #2962FF { label: "Color" }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let bars = round(abs(tb - ta) / (frame.seconds * 1000))

draw line (ta, pa) to (ta, pa + symbol.tick) as "Start" { color: ink, width: 1, style: dashed, extend: both }
draw line (tb, pa) to (tb, pa + symbol.tick) as "End" { color: ink, width: 1, style: dashed, extend: both }
draw line (ta, pa) to (tb, pa) as "Span" { color: ink, width: 2 }
draw note (tb, pa) { text: fmt(bars, "0") + " bars", color: ink, place: above, size: small }
`,
	),
	position('long', 'Long position', 'long', 1),
	position('short', 'Short position', 'short', -1),
	tool(
		'note',
		'Text',
		'notes',
		'note',
		`
tool "Text" { overlay: true }

param label = "Text" { label: "Text" }
param ink: color = #D1D4DC { label: "Text color" }
param backdrop: color = #2962FF { label: "Background" }
param scale = "normal" { label: "Size", options: ["tiny", "small", "normal", "large", "huge"] }

anchor a

draw note a { text: label, color: ink, fill: backdrop, size: scale, place: right }
`,
	),
	tool(
		'measure',
		'Measure',
		'measures',
		'measure',
		`
tool "Measure" { overlay: true }

param up: color = #26A69A { label: "Up color" }
param down: color = #EF5350 { label: "Down color" }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let move = pb - pa
let rise = move >= 0
let bars = round(abs(tb - ta) / (frame.seconds * 1000))

draw box a to b as "Measure" { color: if rise { up } else { down }, fill: if rise { up.alpha(0.15) } else { down.alpha(0.15) }, width: 1 }
draw note (tb, pb) { text: fmtPrice(move) + " (" + fmt(move / pa * 100 ?? 0, "0.00") + "%) · " + fmt(bars, "0") + " bars", color: if rise { up } else { down }, place: above, size: small }
`,
	),
	...EXTRA_TOOLS,
	...MORE_TOOLS,
]

export const toolLabel = (names: Record<string, string>, id: string, fallback: string): string =>
	names[id.replace('builtin:tool:', '')] ?? fallback

export const findBuiltinTool = (id: string): BuiltinTool | undefined =>
	BUILTIN_TOOLS.find((item) => item.id === id)
