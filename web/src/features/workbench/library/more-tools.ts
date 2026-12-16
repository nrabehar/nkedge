import { STROKE, tool } from './tool-factory'
import type { BuiltinTool } from './tool-factory'

const REACH = `param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }`
const LEVEL_STYLE = `param stroke: color = #787B86 { label: "Levels color" }
param edge: color = #2962FF { label: "Edge color" }
param thickness: int = 1 { label: "Width", min: 1, max: 8 }
param look = "solid" { label: "Style", options: ["solid", "dashed", "dotted"] }`

const NAMES = ['a', 'b', 'c', 'd', 'e'] as const

const anchors = (count: number): string =>
	NAMES.slice(0, count)
		.map((name) => `anchor ${name}`)
		.join('\n')

const outline = (count: number, closed: boolean): string => {
	const names = NAMES.slice(0, count)
	const pairs = names.slice(1).map((name, index) => [names[index] ?? name, name] as const)
	if (closed) pairs.push([names.at(-1) ?? 'a', 'a'])
	return pairs
		.map(
			([from, to], index) =>
				`draw line ${from} to ${to} as "Side ${String(index + 1)}" { color: stroke, width: thickness, style: look }`,
		)
		.join('\n')
}

const circle = (): BuiltinTool =>
	tool(
		'circle',
		'Circle',
		'shapes',
		'circle',
		`
tool "Circle" { overlay: true }

${STROKE}
param tint: color = #2962FF26 { label: "Fill" }

anchor center
anchor edge

let (tc, pc) = center
let (te, pe) = edge

let reachTime = abs(te - tc)
let reachPrice = abs(pe - pc)

draw ellipse (tc - reachTime, pc - reachPrice) to (tc + reachTime, pc + reachPrice) as "Circle" { color: stroke, fill: tint, width: thickness, style: look }
draw line center to edge as "Radius" { color: stroke, width: 1, style: dashed }
`,
	)

const polygon = (): BuiltinTool =>
	tool(
		'polygon',
		'Polygon',
		'shapes',
		'polygon',
		`
tool "Polygon" { overlay: true }

${STROKE}

${anchors(5)}

${outline(5, true)}
`,
	)

const path = (): BuiltinTool =>
	tool(
		'path',
		'Path',
		'shapes',
		'path',
		`
tool "Path" { overlay: true }

${STROKE}

${anchors(5)}

${outline(5, false)}
`,
	)

const CURVE_STEPS = 24

const f = (value: number): string => value.toFixed(6)

const curve = (): BuiltinTool => {
	const point = (step: number): string => {
		const u = step / CURVE_STEPS
		const w0 = (1 - u) * (1 - u)
		const w1 = 2 * (1 - u) * u
		const w2 = u * u
		return `(${f(w0)} * ta + ${f(w1)} * tb + ${f(w2)} * tc, ${f(w0)} * pa + ${f(w1)} * pb + ${f(w2)} * pc)`
	}
	const segments = Array.from(
		{ length: CURVE_STEPS },
		(_, step) =>
			`draw line ${point(step)} to ${point(step + 1)} as "Curve ${String(step + 1)}" { color: stroke, width: thickness, style: look }`,
	).join('\n')
	return tool(
		'curve',
		'Curve',
		'shapes',
		'curve',
		`
tool "Curve" { overlay: true }

${STROKE}

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

${segments}
draw line a to b as "Guide 1" { color: stroke, width: 1, style: dotted }
draw line b to c as "Guide 2" { color: stroke, width: 1, style: dotted }
`,
	)
}

const CHANNEL_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618]

const fibChannel = (): BuiltinTool => {
	const lines = CHANNEL_LEVELS.map((level, index) => {
		const color = index === 0 || level === 1 ? 'edge' : 'stroke'
		return `draw line (ta, pa + shift * ${String(level)}) to (tb, pb + shift * ${String(level)}) as "${String(level)}" { color: ${color}, width: thickness, style: look, extend: reach }
draw note (if tb > ta { tb } else { ta }, pb + shift * ${String(level)}) { text: "${String(level)}", color: ${color}, place: right, size: small }`
	})
	return tool(
		'fib-channel',
		'Fib channel',
		'fib',
		'fibChannel',
		`
tool "Fib channel" { overlay: true }

${LEVEL_STYLE}
${REACH}

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

let slope = (pb - pa) / (tb - ta) ?? 0
let shift = pc - (pa + slope * (tc - ta))

draw line a to b as "Base" { color: edge, width: 1, style: dashed }
${lines.join('\n')}
`,
	)
}

const FAN_LEVELS = [0.25, 0.382, 0.5, 0.618, 0.75, 1]

const fibFan = (): BuiltinTool => {
	const lines = FAN_LEVELS.flatMap((level) => {
		const key = String(level)
		return [
			`draw line a to (tb, pa + dp * ${key}) as "${key} price" { color: stroke, width: thickness, style: look, extend: reach }`,
			`draw line a to (ta + dt * ${key}, pb) as "${key} time" { color: stroke, width: thickness, style: look, extend: reach }`,
		]
	})
	return tool(
		'fib-fan',
		'Fib speed resistance fan',
		'fib',
		'fibFan',
		`
tool "Fib speed resistance fan" { overlay: true }

${LEVEL_STYLE}
param reach = "right" { label: "Extend", options: ["none", "right"] }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let dt = tb - ta
let dp = pb - pa

draw box a to b as "Frame" { color: edge, width: 1, style: dashed }
${lines.join('\n')}
draw line a to b as "Diagonal" { color: edge, width: thickness, style: look, extend: reach }
`,
	)
}

const CIRCLE_LEVELS = [0.382, 0.5, 0.618, 1, 1.618, 2.618]

const fibCircles = (): BuiltinTool => {
	const rings = CIRCLE_LEVELS.map((level, index) => {
		const key = String(level)
		const color = index === 3 ? 'edge' : 'stroke'
		return `draw ellipse (ta - rt * ${key}, pa - rp * ${key}) to (ta + rt * ${key}, pa + rp * ${key}) as "${key}" { color: ${color}, width: thickness, style: look }`
	})
	return tool(
		'fib-circles',
		'Fib circles',
		'fib',
		'fibCircles',
		`
tool "Fib circles" { overlay: true }

${LEVEL_STYLE}

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let rt = abs(tb - ta)
let rp = abs(pb - pa)

draw line a to b as "Radius" { color: edge, width: 1, style: dashed }
${rings.join('\n')}
`,
	)
}

const GANN_ANGLES: readonly { name: string; ratio: number }[] = [
	{ name: '1x8', ratio: 1 / 8 },
	{ name: '1x4', ratio: 1 / 4 },
	{ name: '1x3', ratio: 1 / 3 },
	{ name: '1x2', ratio: 1 / 2 },
	{ name: '1x1', ratio: 1 },
	{ name: '2x1', ratio: 2 },
	{ name: '3x1', ratio: 3 },
	{ name: '4x1', ratio: 4 },
	{ name: '8x1', ratio: 8 },
]

const gannFan = (): BuiltinTool => {
	const lines = GANN_ANGLES.map(({ name, ratio }) => {
		const color = name === '1x1' ? 'edge' : 'stroke'
		const ratioText = ratio.toFixed(6)
		return `draw line a to (tb, pa + dp * ${ratioText}) as "${name}" { color: ${color}, width: thickness, style: look, extend: right }
draw note (tb, pa + dp * ${ratioText}) { text: "${name}", color: ${color}, place: right, size: small }`
	})
	return tool(
		'gann-fan',
		'Gann fan',
		'gann',
		'gannFan',
		`
tool "Gann fan" { overlay: true }

${LEVEL_STYLE}

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let dp = pb - pa

${lines.join('\n')}
`,
	)
}

const GANN_DIVISIONS = [0.25, 0.382, 0.5, 0.618, 0.75]

const gannBox = (): BuiltinTool => {
	const grid = GANN_DIVISIONS.flatMap((level) => {
		const key = String(level)
		return [
			`draw line (ta + dt * ${key}, pa) to (ta + dt * ${key}, pb) as "${key} time" { color: stroke, width: 1, style: dotted }`,
			`draw line (ta, pa + dp * ${key}) to (tb, pa + dp * ${key}) as "${key} price" { color: stroke, width: 1, style: dotted }`,
		]
	})
	return tool(
		'gann-box',
		'Gann box',
		'gann',
		'gannBox',
		`
tool "Gann box" { overlay: true }

${LEVEL_STYLE}
param tint: color = #2962FF14 { label: "Fill" }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let dt = tb - ta
let dp = pb - pa

draw box a to b as "Box" { color: edge, fill: tint, width: thickness, style: look }
${grid.join('\n')}
draw line a to b as "Diagonal" { color: edge, width: thickness, style: look }
draw line (ta, pb) to (tb, pa) as "Counter diagonal" { color: edge, width: thickness, style: look }
`,
	)
}

const gannSquare = (): BuiltinTool =>
	tool(
		'gann-square',
		'Gann square',
		'gann',
		'gannSquare',
		`
tool "Gann square" { overlay: true }

${LEVEL_STYLE}
param tint: color = #2962FF14 { label: "Fill" }

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let dirT = if tb >= ta { 1 } else { -1 }
let dirP = if pb >= pa { 1 } else { -1 }
let reachTime = abs(tb - ta)
let reachPrice = abs(pb - pa)

draw box a to (ta + dirT * reachTime, pa + dirP * reachPrice) as "Square" { color: edge, fill: tint, width: thickness, style: look }
draw line a to (ta + dirT * reachTime, pa + dirP * reachPrice) as "Diagonal" { color: edge, width: thickness, style: look }
draw line (ta, pa + dirP * reachPrice) to (ta + dirT * reachTime, pa) as "Counter diagonal" { color: edge, width: thickness, style: look }
draw line (ta + dirT * reachTime / 2, pa) to (ta + dirT * reachTime / 2, pa + dirP * reachPrice) as "Vertical" { color: stroke, width: 1, style: dotted }
draw line (ta, pa + dirP * reachPrice / 2) to (ta + dirT * reachTime, pa + dirP * reachPrice / 2) as "Horizontal" { color: stroke, width: 1, style: dotted }
`,
	)

const callout = (): BuiltinTool =>
	tool(
		'callout',
		'Callout',
		'notes',
		'callout',
		`
tool "Callout" { overlay: true }

param label = "Comment" { label: "Text" }
param ink: color = #FFFFFF { label: "Text color" }
param backdrop: color = #2962FF { label: "Background" }
param scale = "normal" { label: "Size", options: ["tiny", "small", "normal", "large", "huge"] }

anchor target
anchor box

draw line target to box as "Pointer" { color: backdrop, width: 1 }
draw note box { text: label, color: ink, fill: backdrop, size: scale, place: center }
`,
	)

const comment = (): BuiltinTool =>
	tool(
		'comment',
		'Comment',
		'notes',
		'comment',
		`
tool "Comment" { overlay: true }

param label = "Comment" { label: "Text" }
param ink: color = #131722 { label: "Text color" }
param backdrop: color = #F7C948 { label: "Background" }
param scale = "normal" { label: "Size", options: ["tiny", "small", "normal", "large", "huge"] }

anchor a

draw note a { text: label, color: ink, fill: backdrop, size: scale, place: above }
`,
	)

export const MORE_TOOLS: readonly BuiltinTool[] = [
	circle(),
	polygon(),
	path(),
	curve(),
	fibChannel(),
	fibFan(),
	fibCircles(),
	gannFan(),
	gannBox(),
	gannSquare(),
	callout(),
	comment(),
]
