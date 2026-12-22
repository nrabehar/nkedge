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

export const TOOL_ICON_NAMES = [
	'trend',
	'ray',
	'extended',
	'horizontal',
	'horizontalRay',
	'vertical',
	'channel',
	'pitchfork',
	'fib',
	'rectangle',
	'long',
	'short',
	'note',
	'measure',
	'cross',
	'fibExtension',
	'triangle',
	'priceRange',
	'dateRange',
	'arrow',
	'info',
	'ellipse',
	'flat',
	'disjoint',
	'schiff',
	'abcd',
	'xabcd',
	'headShoulders',
	'impulse',
	'correction',
	'cycle',
	'timeZones',
	'label',
	'emoji',
	'circle',
	'polygon',
	'path',
	'curve',
	'fibChannel',
	'fibFan',
	'fibCircles',
	'gannFan',
	'gannBox',
	'gannSquare',
	'callout',
	'comment',
] as const

export type ToolIcon = (typeof TOOL_ICON_NAMES)[number]

export const isToolIcon = (value: string | undefined): value is ToolIcon =>
	TOOL_ICON_NAMES.some((name) => name === value)

export type BuiltinTool = {
	id: string
	name: string
	group: ToolGroup
	icon: ToolIcon
	source: string
	seed?: Readonly<Record<string, { bars: number; price: number }>>
}
