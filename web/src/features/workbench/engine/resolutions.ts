export const RESOLUTION_CODES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'] as const

export type ResolutionCode = (typeof RESOLUTION_CODES)[number]

export const RESOLUTIONS: readonly { code: ResolutionCode; seconds: number; label: string }[] = [
	{ code: 'M1', seconds: 60, label: '1m' },
	{ code: 'M5', seconds: 300, label: '5m' },
	{ code: 'M15', seconds: 900, label: '15m' },
	{ code: 'M30', seconds: 1800, label: '30m' },
	{ code: 'H1', seconds: 3600, label: '1H' },
	{ code: 'H4', seconds: 14_400, label: '4H' },
	{ code: 'D1', seconds: 86_400, label: '1D' },
	{ code: 'W1', seconds: 604_800, label: '1W' },
]

export const secondsOf = (code: ResolutionCode): number =>
	RESOLUTIONS.find((item) => item.code === code)?.seconds ?? 60
