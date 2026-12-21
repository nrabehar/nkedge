import { z } from 'zod'

export type ResolutionCode = string
export type SourceCode = 'M1' | 'M5' | 'M15' | 'M30' | 'H1' | 'H4' | 'D1' | 'W1'
export type ResolutionUnit = 'M' | 'H' | 'D' | 'W' | 'MN'

export type ResolutionInfo = {
	code: ResolutionCode
	unit: ResolutionUnit
	count: number
	seconds: number
	label: string
	source: { code: SourceCode; factor: number } | undefined
}

const MONTH = 2_592_000

const UNIT_SECONDS: Readonly<Record<ResolutionUnit, number>> = {
	M: 60,
	H: 3600,
	D: 86_400,
	W: 604_800,
	MN: MONTH,
}

const UNIT_LABELS: Readonly<Record<ResolutionUnit, string>> = {
	M: 'm',
	H: 'H',
	D: 'D',
	W: 'W',
	MN: 'M',
}

const OWN: readonly { code: SourceCode; seconds: number }[] = [
	{ code: 'M1', seconds: 60 },
	{ code: 'M5', seconds: 300 },
	{ code: 'M15', seconds: 900 },
	{ code: 'M30', seconds: 1800 },
	{ code: 'H1', seconds: 3600 },
	{ code: 'H4', seconds: 14_400 },
	{ code: 'D1', seconds: 86_400 },
	{ code: 'W1', seconds: 604_800 },
]

const PATTERN = /^(MN|M|H|D|W)(\d+)$/

const isUnit = (value: string): value is ResolutionUnit => value in UNIT_SECONDS

export const parseResolution = (
	code: string,
): { unit: ResolutionUnit; count: number } | undefined => {
	const match = PATTERN.exec(code)
	const unit = match?.[1]
	const count = Number(match?.[2])
	if (unit === undefined || !isUnit(unit) || !Number.isSafeInteger(count) || count < 1) {
		return undefined
	}
	return { unit, count }
}

export const isResolutionCode = (value: string): boolean => parseResolution(value) !== undefined

export const resolutionSchema = z.string().refine(isResolutionCode)

export const resolutionCode = (unit: ResolutionUnit, count: number): ResolutionCode =>
	`${unit}${String(count)}`

const sourceFor = (
	unit: ResolutionUnit,
	seconds: number,
	code: string,
): ResolutionInfo['source'] => {
	if (OWN.some((own) => own.code === code)) return undefined
	if (unit === 'MN') return { code: 'D1', factor: 1 }
	const divisor = OWN.findLast((own) => own.seconds <= seconds && seconds % own.seconds === 0)
	return divisor ? { code: divisor.code, factor: seconds / divisor.seconds } : undefined
}

export const infoOf = (code: ResolutionCode): ResolutionInfo | undefined => {
	const parsed = parseResolution(code)
	if (!parsed) return undefined
	const seconds = parsed.count * UNIT_SECONDS[parsed.unit]
	return {
		code,
		unit: parsed.unit,
		count: parsed.count,
		seconds,
		label: `${String(parsed.count)}${UNIT_LABELS[parsed.unit]}`,
		source: sourceFor(parsed.unit, seconds, code),
	}
}

export const PRESET_CODES: readonly ResolutionCode[] = [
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
]

export const DEFAULT_FAVORITES: readonly ResolutionCode[] = [
	'M1',
	'M5',
	'M15',
	'M30',
	'H1',
	'H4',
	'D1',
	'W1',
	'MN1',
]

export const RESOLUTIONS: readonly ResolutionInfo[] = PRESET_CODES.flatMap((code) => {
	const info = infoOf(code)
	return info ? [info] : []
})

export const secondsOf = (code: ResolutionCode): number => infoOf(code)?.seconds ?? 60
