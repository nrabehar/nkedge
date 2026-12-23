import { z } from 'zod'

export type ResolutionCode = string
export type ResolutionUnit = 'T' | 'S' | 'M' | 'H' | 'D' | 'W' | 'MN'

export type ResolutionInfo = {
	code: ResolutionCode
	unit: ResolutionUnit
	count: number
	seconds: number
	label: string
	source: { code: ResolutionCode; factor: number } | undefined
	available: boolean
}

const MONTH = 2_592_000

const UNIT_SECONDS: Readonly<Record<ResolutionUnit, number>> = {
	T: 1,
	S: 1,
	M: 60,
	H: 3600,
	D: 86_400,
	W: 604_800,
	MN: MONTH,
}

const UNIT_LABELS: Readonly<Record<ResolutionUnit, string>> = {
	T: 'T',
	S: 's',
	M: 'm',
	H: 'h',
	D: 'D',
	W: 'W',
	MN: 'M',
}

type Native = { code: ResolutionCode; unit: ResolutionUnit; count: number; seconds: number }

const DAY = 86_400
const MONTH_DAYS = 31
const FIXED_UNITS: readonly ResolutionUnit[] = ['S', 'M', 'H', 'D', 'W']

let natives: readonly Native[] = []
const listeners = new Set<() => void>()

const PATTERN = /^(MN|T|S|M|H|D|W)(\d+)$/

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

type Sourcing = Pick<ResolutionInfo, 'source' | 'available'>

const UNAVAILABLE: Sourcing = { source: undefined, available: false }
const DIRECT: Sourcing = { source: undefined, available: true }

const largestDivisor = (pool: readonly Native[], amount: number, of: (native: Native) => number) =>
	pool.findLast((native) => of(native) <= amount && amount % of(native) === 0)

const sourceFor = (
	unit: ResolutionUnit,
	count: number,
	seconds: number,
	code: string,
): Sourcing => {
	if (natives.some((native) => native.code === code)) return DIRECT
	if (unit === 'T') return natives.some((native) => native.unit === 'T') ? DIRECT : UNAVAILABLE
	if (unit === 'MN') {
		const monthly = largestDivisor(
			natives.filter((native) => native.unit === 'MN'),
			count,
			(native) => native.count,
		)
		if (monthly)
			return {
				source: { code: monthly.code, factor: count / monthly.count },
				available: true,
			}
		const daily = largestDivisor(
			natives.filter((native) => FIXED_UNITS.includes(native.unit)),
			DAY,
			(native) => native.seconds,
		)
		return daily
			? {
					source: {
						code: daily.code,
						factor: (MONTH_DAYS * count * DAY) / daily.seconds,
					},
					available: true,
				}
			: UNAVAILABLE
	}
	const divisor = largestDivisor(
		natives.filter((native) => FIXED_UNITS.includes(native.unit)),
		seconds,
		(native) => native.seconds,
	)
	return divisor
		? { source: { code: divisor.code, factor: seconds / divisor.seconds }, available: true }
		: UNAVAILABLE
}

const labelOf = (unit: ResolutionUnit, count: number): string =>
	count === 1 && (unit === 'D' || unit === 'W' || unit === 'MN')
		? UNIT_LABELS[unit]
		: `${String(count)}${UNIT_LABELS[unit]}`

export const infoOf = (code: ResolutionCode): ResolutionInfo | undefined => {
	const parsed = parseResolution(code)
	if (!parsed) return undefined
	const seconds = parsed.unit === 'T' ? UNIT_SECONDS.T : parsed.count * UNIT_SECONDS[parsed.unit]
	return {
		code,
		unit: parsed.unit,
		count: parsed.count,
		seconds,
		label: labelOf(parsed.unit, parsed.count),
		...sourceFor(parsed.unit, parsed.count, seconds, code),
	}
}

export const setNativeResolutions = (codes: readonly string[]): void => {
	const parsed = codes
		.flatMap((code): Native[] => {
			const info = parseResolution(code)
			return info ? [{ code, ...info, seconds: info.count * UNIT_SECONDS[info.unit] }] : []
		})
		.toSorted((a, b) => a.seconds - b.seconds)
	const same =
		parsed.length === natives.length &&
		parsed.every((item, index) => item.code === natives[index]?.code)
	if (same) return
	natives = parsed
	for (const listener of listeners) listener()
}

export const nativeResolutions = {
	get: (): readonly Native[] => natives,
	subscribe: (listener: () => void) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
}

export const PRESET_CODES: readonly ResolutionCode[] = [
	'S1',
	'S5',
	'S10',
	'S15',
	'S30',
	'S45',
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

export const TICK_PRESETS: readonly ResolutionCode[] = ['T1', 'T10', 'T100', 'T1000']

export const tickCount = (code: ResolutionCode): number | undefined => {
	const parsed = parseResolution(code)
	return parsed?.unit === 'T' ? parsed.count : undefined
}

export const presetInfos = (): ResolutionInfo[] =>
	PRESET_CODES.flatMap((code) => {
		const info = infoOf(code)
		return info ? [info] : []
	})

export const orderOf = (info: ResolutionInfo): number =>
	info.unit === 'T' ? info.count - Number.MAX_SAFE_INTEGER : info.seconds

export const secondsOf = (code: ResolutionCode): number => infoOf(code)?.seconds ?? 60
