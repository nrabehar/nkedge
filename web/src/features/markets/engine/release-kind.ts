const RULES = [
	['holiday', /holiday/i],
	[
		'speech',
		/speech|speaks|testif|testimony|press conference|minutes|statement|report hearing|beige book|summary of opinions/i,
	],
	['auction', /auction|bond sale|bill sale/i],
	[
		'energy',
		/crude|gasoline|natural gas|oil (stock|inventor|rig)|rig count|eia |api weekly|distillate/i,
	],
	['unemployment', /unemploy|jobless|claimant|initial claims|continuing claims/i],
	[
		'inflation',
		/inflation|cpi|ppi|pce price|price index|hicp|producer price|consumer price|import prices|export prices|deflator/i,
	],
	['jobs', /payroll|employment|jobs|jolts|wage|earnings|labou?r|participation rate|adp /i],
	[
		'rate',
		/rate decision|interest rate|funds rate|refinancing|deposit facility|bank rate|cash rate|loan prime|policy rate|rate statement|rate projection/i,
	],
	[
		'surveys',
		/pmi|confidence|sentiment|ism |ifo|zew|tankan|business climate|optimism|expectations|manufacturing index|economy watchers|survey/i,
	],
	['growth', /gdp|economic growth/i],
	[
		'consumers',
		/retail sales|household spending|personal (income|spending|consumption)|consumer credit|vehicle sales/i,
	],
	['housing', /home|housing|building permits|mortgage|construction|house price|dwelling/i],
	[
		'factories',
		/industrial|factory|durable|machinery|manufacturing|capacity|inventories|production|new orders/i,
	],
	['trade', /trade balance|balance of trade|exports|imports|current account|goods trade/i],
] as const

export type ReleaseKind = (typeof RULES)[number][0] | 'other'

export const RELEASE_KINDS: readonly ReleaseKind[] = [
	'rate',
	'inflation',
	'jobs',
	'unemployment',
	'growth',
	'consumers',
	'surveys',
	'factories',
	'housing',
	'trade',
	'energy',
	'speech',
	'auction',
	'holiday',
]

export const releaseKind = (title: string): ReleaseKind =>
	RULES.find(([, pattern]) => pattern.test(title))?.[0] ?? 'other'
