export const RESOLUTION_CODES = [
	'M1',
	'M2',
	'M3',
	'M5',
	'M10',
	'M15',
	'M30',
	'M45',
	'H1',
	'H2',
	'H3',
	'H4',
	'H6',
	'H8',
	'H12',
	'D1',
	'W1',
	'MN1',
	'MN3',
] as const

export type ResolutionCode = (typeof RESOLUTION_CODES)[number]

export type SourceCode = 'M1' | 'M5' | 'M15' | 'M30' | 'H1' | 'H4' | 'D1' | 'W1'

export type ResolutionInfo = {
	code: ResolutionCode
	seconds: number
	label: string
	main: boolean
	source: { code: SourceCode; factor: number } | undefined
}

const own = (code: SourceCode, seconds: number, label: string): ResolutionInfo => ({
	code,
	seconds,
	label,
	main: true,
	source: undefined,
})

const derived = (
	code: ResolutionCode,
	seconds: number,
	label: string,
	source: SourceCode,
	factor: number,
	main = false,
): ResolutionInfo => ({ code, seconds, label, main, source: { code: source, factor } })

const MONTH = 2_592_000

export const RESOLUTIONS: readonly ResolutionInfo[] = [
	own('M1', 60, '1m'),
	derived('M2', 120, '2m', 'M1', 2),
	derived('M3', 180, '3m', 'M1', 3),
	own('M5', 300, '5m'),
	derived('M10', 600, '10m', 'M5', 2),
	own('M15', 900, '15m'),
	own('M30', 1800, '30m'),
	derived('M45', 2700, '45m', 'M15', 3),
	own('H1', 3600, '1H'),
	derived('H2', 7200, '2H', 'H1', 2),
	derived('H3', 10_800, '3H', 'H1', 3),
	own('H4', 14_400, '4H'),
	derived('H6', 21_600, '6H', 'H1', 6),
	derived('H8', 28_800, '8H', 'H1', 8),
	derived('H12', 43_200, '12H', 'H1', 12),
	own('D1', 86_400, '1D'),
	own('W1', 604_800, '1W'),
	derived('MN1', MONTH, '1M', 'D1', 1, true),
	derived('MN3', MONTH * 3, '3M', 'D1', 1),
]

export const MAIN_RESOLUTIONS = RESOLUTIONS.filter((item) => item.main)
export const EXTRA_RESOLUTIONS = RESOLUTIONS.filter((item) => !item.main)

export const secondsOf = (code: ResolutionCode): number =>
	RESOLUTIONS.find((item) => item.code === code)?.seconds ?? 60

export const infoOf = (code: ResolutionCode): ResolutionInfo | undefined =>
	RESOLUTIONS.find((item) => item.code === code)
