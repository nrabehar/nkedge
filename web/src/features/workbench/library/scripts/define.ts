export type BuiltinScript = {
	id: string
	name: string
	category:
		| 'trend'
		| 'momentum'
		| 'volatility'
		| 'volume'
		| 'levels'
		| 'statistics'
		| 'structure'
		| 'cycles'
		| 'timeframe'
		| 'strategy'
	source: string
}

export const script = (
	id: string,
	name: string,
	category: BuiltinScript['category'],
	source: string,
): BuiltinScript => ({ id: `builtin:${id}`, name, category, source: `${source.trim()}\n` })
