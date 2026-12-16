import { STROKE, tool } from './tool-factory'
import type { BuiltinTool, ToolGroup, ToolIcon } from './tool-factory'

const REACH = `param reach = "none" { label: "Extend", options: ["none", "left", "right", "both"] }`

const anchorsOf = (names: readonly string[]): string =>
	names.map((name) => `anchor ${name}`).join('\n')

const unpack = (names: readonly string[]): string =>
	names.map((name) => `let (t${name}, p${name}) = ${name}`).join('\n')

const label = (name: string, text: string, place: 'above' | 'below'): string =>
	`draw note (t${name}, p${name}) { text: "${text}", color: stroke, place: ${place}, size: small }`

const segments = (names: readonly string[], titlePrefix: string): string =>
	names
		.slice(1)
		.map(
			(name, index) =>
				`draw line ${names[index] ?? name} to ${name} as "${titlePrefix} ${String(index + 1)}" { color: stroke, width: thickness, style: look }`,
		)
		.join('\n')

const polyline = (
	id: string,
	name: string,
	group: ToolGroup,
	icon: ToolIcon,
	names: readonly string[],
	labels: readonly string[],
	extra = '',
): BuiltinTool =>
	tool(
		id,
		name,
		group,
		icon,
		`
tool "${name}" { overlay: true }

${STROKE}

${anchorsOf(names)}

${unpack(names)}

${segments(names, 'Leg')}
${extra}
${names
	.map((point, index) => {
		const rises = index % 2 === 0
		return label(point, labels[index] ?? point, rises ? 'below' : 'above')
	})
	.join('\n')}
`,
	)

const pitchfork = (id: string, name: string, startTime: string, startPrice: string): BuiltinTool =>
	tool(
		id,
		name,
		'pitchforks',
		'schiff',
		`
tool "${name}" { overlay: true }

${STROKE}

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

let tm = (tb + tc) / 2
let pm = (pb + pc) / 2
let ts = ${startTime}
let ps = ${startPrice}

draw line (ts, ps) to (tm, pm) as "Median" { color: stroke, width: thickness, style: look, extend: right }
draw line (tb, pb) to (tb + tm - ts, pb + pm - ps) as "Upper" { color: stroke, width: thickness, style: look, extend: right }
draw line (tc, pc) to (tc + tm - ts, pc + pm - ps) as "Lower" { color: stroke, width: thickness, style: look, extend: right }
draw line b to c as "Handle" { color: stroke, width: 1, style: dashed }
`,
	)

const EMOJIS = ['😀', '😍', '🚀', '🔥', '💰', '📈', '📉', '⚠️', '✅', '❌', '⭐', '👍', '👎']

const FIB_ZONES = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55]
const CYCLE_COUNT = 12

const timeZones = (): string => {
	const lines = FIB_ZONES.map((step) => {
		const at = `ta + span * ${String(step)}`
		return `draw line (${at}, pa) to (${at}, pa + symbol.tick) as "${String(step)}" { color: stroke, width: thickness, style: look, extend: both }
draw note (${at}, pa) { text: "${String(step)}", color: stroke, place: above, size: small }`
	})
	return `
tool "Fib time zones" { overlay: true }

${STROKE}

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let span = max(abs(tb - ta), frame.seconds * 1000)

${lines.join('\n')}
`
}

const cyclicLines = (): string => {
	const lines = Array.from({ length: CYCLE_COUNT }, (_, index) => {
		const at = `ta + span * ${String(index)}`
		return `draw line (${at}, pa) to (${at}, pa + symbol.tick) as "Cycle ${String(index)}" { color: stroke, width: thickness, style: look, extend: both }`
	})
	return `
tool "Cyclic lines" { overlay: true }

${STROKE}

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let span = max(abs(tb - ta), frame.seconds * 1000)

${lines.join('\n')}
`
}

export const EXTRA_TOOLS: readonly BuiltinTool[] = [
	tool(
		'arrow',
		'Arrow',
		'lines',
		'arrow',
		`
tool "Arrow" { overlay: true }

${STROKE}

anchor a
anchor b

draw line a to b as "Arrow" { color: stroke, width: thickness, style: look, arrow: end }
`,
	),
	tool(
		'info-line',
		'Info line',
		'lines',
		'info',
		`
tool "Info line" { overlay: true }

${STROKE}

anchor a
anchor b

let (ta, pa) = a
let (tb, pb) = b

let move = pb - pa
let bars = round(abs(tb - ta) / (frame.seconds * 1000))

draw line a to b as "Info line" { color: stroke, width: thickness, style: look }
draw note (tb, pb) { text: fmtPrice(move) + " (" + fmt(move / pa * 100 ?? 0, "0.00") + "%) · " + fmt(bars, "0") + " bars", color: stroke, place: right, size: small }
`,
	),
	tool(
		'flat-channel',
		'Flat top/bottom',
		'channels',
		'flat',
		`
tool "Flat top/bottom" { overlay: true }

${STROKE}
${REACH}

anchor a
anchor b
anchor c

let (ta, pa) = a
let (tb, pb) = b
let (tc, pc) = c

draw line a to b as "Trend" { color: stroke, width: thickness, style: look, extend: reach }
draw line (ta, pc) to (tb, pc) as "Flat" { color: stroke, width: thickness, style: look, extend: reach }
draw line (ta, pa) to (ta, pc) as "Left side" { color: stroke, width: 1, style: dashed }
draw line (tb, pb) to (tb, pc) as "Right side" { color: stroke, width: 1, style: dashed }
`,
	),
	tool(
		'disjoint-channel',
		'Disjoint channel',
		'channels',
		'disjoint',
		`
tool "Disjoint channel" { overlay: true }

${STROKE}
${REACH}

anchor a
anchor b
anchor c
anchor d

draw line a to b as "First" { color: stroke, width: thickness, style: look, extend: reach }
draw line c to d as "Second" { color: stroke, width: thickness, style: look, extend: reach }
draw line a to c as "Start" { color: stroke, width: 1, style: dashed }
draw line b to d as "End" { color: stroke, width: 1, style: dashed }
`,
	),
	pitchfork('schiff', 'Schiff pitchfork', '(ta + tb) / 2', '(pa + pb) / 2'),
	pitchfork('modified-schiff', 'Modified Schiff pitchfork', '(ta + tb) / 2', 'pa'),
	tool('fib-time-zones', 'Fib time zones', 'cycles', 'timeZones', timeZones()),
	tool('cyclic-lines', 'Cyclic lines', 'cycles', 'cycle', cyclicLines()),
	polyline(
		'abcd',
		'ABCD pattern',
		'patterns',
		'abcd',
		['a', 'b', 'c', 'd'],
		['A', 'B', 'C', 'D'],
		'draw line a to c as "AC" { color: stroke, width: 1, style: dashed }\ndraw line b to d as "BD" { color: stroke, width: 1, style: dashed }',
	),
	polyline(
		'xabcd',
		'XABCD pattern',
		'patterns',
		'xabcd',
		['x', 'a', 'b', 'c', 'd'],
		['X', 'A', 'B', 'C', 'D'],
		'draw line x to b as "XB" { color: stroke, width: 1, style: dashed }\ndraw line a to c as "AC" { color: stroke, width: 1, style: dashed }\ndraw line b to d as "BD" { color: stroke, width: 1, style: dashed }\ndraw line x to d as "XD" { color: stroke, width: 1, style: dashed }',
	),
	polyline(
		'head-shoulders',
		'Head and shoulders',
		'patterns',
		'headShoulders',
		['ls', 'n1', 'head', 'n2', 'rs'],
		['Left shoulder', '', 'Head', '', 'Right shoulder'],
		'draw line n1 to n2 as "Neckline" { color: stroke, width: thickness, style: dashed, extend: right }',
	),
	polyline(
		'elliott-impulse',
		'Elliott impulse wave',
		'waves',
		'impulse',
		['w0', 'w1', 'w2', 'w3', 'w4', 'w5'],
		['0', '1', '2', '3', '4', '5'],
	),
	polyline(
		'elliott-correction',
		'Elliott correction wave',
		'waves',
		'correction',
		['w0', 'wa', 'wb', 'wc'],
		['0', 'A', 'B', 'C'],
	),
	tool(
		'ellipse',
		'Ellipse',
		'shapes',
		'ellipse',
		`
tool "Ellipse" { overlay: true }

${STROKE}
param tint: color = #2962FF26 { label: "Fill" }

anchor a
anchor b

draw ellipse a to b as "Ellipse" { color: stroke, fill: tint, width: thickness, style: look }
`,
	),
	tool(
		'emoji',
		'Emoji',
		'notes',
		'emoji',
		`
tool "Emoji" { overlay: true }

param glyph = "😀" { label: "Emoji", options: [${EMOJIS.map((item) => `"${item}"`).join(', ')}] }
param scale = "huge" { label: "Size", options: ["small", "normal", "large", "huge"] }

anchor a

draw note a { text: glyph, size: scale, place: center }
`,
	),
	tool(
		'price-label',
		'Price label',
		'notes',
		'label',
		`
tool "Price label" { overlay: true }

param ink: color = #FFFFFF { label: "Text color" }
param backdrop: color = #2962FF { label: "Background" }

anchor a

let (t, p) = a

draw note a { text: fmtPrice(p), color: ink, fill: backdrop, place: right, size: small }
`,
	),
]
