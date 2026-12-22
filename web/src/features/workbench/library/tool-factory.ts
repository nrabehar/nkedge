export type ToolGroup =
	| 'lines'
	| 'channels'
	| 'pitchforks'
	| 'fib'
	| 'gann'
	| 'patterns'
	| 'waves'
	| 'cycles'
	| 'shapes'
	| 'positions'
	| 'measures'
	| 'notes'

export type ToolIcon =
	| 'trend'
	| 'ray'
	| 'extended'
	| 'horizontal'
	| 'horizontalRay'
	| 'vertical'
	| 'channel'
	| 'pitchfork'
	| 'fib'
	| 'rectangle'
	| 'long'
	| 'short'
	| 'note'
	| 'measure'
	| 'cross'
	| 'fibExtension'
	| 'triangle'
	| 'priceRange'
	| 'dateRange'
	| 'arrow'
	| 'info'
	| 'ellipse'
	| 'flat'
	| 'disjoint'
	| 'schiff'
	| 'abcd'
	| 'xabcd'
	| 'headShoulders'
	| 'impulse'
	| 'correction'
	| 'cycle'
	| 'timeZones'
	| 'label'
	| 'emoji'
	| 'circle'
	| 'polygon'
	| 'path'
	| 'curve'
	| 'fibChannel'
	| 'fibFan'
	| 'fibCircles'
	| 'gannFan'
	| 'gannBox'
	| 'gannSquare'
	| 'callout'
	| 'comment'

export type BuiltinTool = {
	id: string
	name: string
	group: ToolGroup
	icon: ToolIcon
	source: string
	seed?: Readonly<Record<string, { bars: number; price: number }>>
}

export const STROKE = `param stroke: color = #2962FF { label: "Color" }
param thickness: int = 2 { label: "Width", min: 1, max: 8 }
param look = "solid" { label: "Style", options: ["solid", "dashed", "dotted"] }`

export const tool = (
	id: string,
	name: string,
	group: ToolGroup,
	icon: ToolIcon,
	source: string,
): BuiltinTool => ({ id: `builtin:tool:${id}`, name, group, icon, source: `${source.trim()}\n` })
