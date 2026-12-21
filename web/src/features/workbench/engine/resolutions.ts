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

type Native = { code: ResolutionCode; seconds: number }

const DEFAULT_NATIVES: readonly Native[] = [
	{ code: 'M1', seconds: 60 },
	{ code: 'M5', seconds: 300 },
	{ code: 'M15', seconds: 900 },
	{ code: 'M30', seconds: 1800 },
	{ code: 'H1', seconds: 3600 },
	{ code: 'H4', seconds: 14_400 },
	{ code: 'D1', seconds: 86_400 },
	{ code: 'W1', seconds: 604_800 },
]

let natives: readonly Native[] = DEFAULT_NATIVES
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

const sourceFor = (
	unit: ResolutionUnit,
	seconds: number,
	code: string,
): Pick<ResolutionInfo, 'source' | 'available'> => {
	if (unit === 'T') return { source: undefined, available: true }
	if (natives.some((native) => native.code === code))
		return { source: undefined, available: true }
	const pool = unit === 'MN' ? natives.filter((native) => native.code === 'D1') : natives
	const divisor =
		unit === 'MN'
			? pool[0]
			: pool.findLast((native) => native.seconds <= seconds && seconds % native.seconds === 0)
	return divisor
		? {
				source: {
					code: divisor.code,
					factor: unit === 'MN' ? 1 : seconds / divisor.seconds,
				},
				available: true,
			}
		: { source: undefined, available: false }
}

const labelOf = (unit: ResolutionUnit, count: number): string =>
	count === 1 && (unit === 'D' || unit === 'W' || unit === 'MN')
		? UNIT_LABELS[unit]
		: `${String(count)}${UNIT_LABELS[unit]}`

export const infoOf = (code: ResolutionCode): ResolutionInfo | undefined => {
	const parsed = parseResolution(code)
	if (!parsed) return undefined
	const seconds = parsed.count * UNIT_SECONDS[parsed.unit]
	return {
		code,
		unit: parsed.unit,
		count: parsed.count,
		seconds,
		label: labelOf(parsed.unit, parsed.count),
		...sourceFor(parsed.unit, seconds, code),
	}
}

export const setNativeResolutions = (codes: readonly string[]): void => {
	const parsed = codes
		.flatMap((code): Native[] => {
			const info = parseResolution(code)
			return info && info.unit !== 'MN' && info.unit !== 'T'
				? [{ code, seconds: info.count * UNIT_SECONDS[info.unit] }]
				: []
		})
		.toSorted((a, b) => a.seconds - b.seconds)
	const same =
		parsed.length === natives.length &&
		parsed.every((item, index) => item.code === natives[index]?.code)
	if (parsed.length === 0 || same) return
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

export const DEFAULT_FAVORITES: readonly ResolutionCode[] = [
	'M1',
	'M3',
	'M5',
	'M15',
	'M30',
	'H1',
	'H4',
	'D1',
	'W1',
]

export const TICK_PRESETS: readonly ResolutionCode[] = ['T1', 'T10', 'T100', 'T1000']

export const tickCount = (code: ResolutionCode): number | undefined => {
	const parsed = parseResolution(code)
	return parsed?.unit === 'T' ? parsed.count : undefined
}

export const finestNative = (): ResolutionCode => natives[0]?.code ?? 'M1'

export const presetInfos = (): ResolutionInfo[] =>
	PRESET_CODES.flatMap((code) => {
		const info = infoOf(code)
		return info ? [info] : []
	})

export const secondsOf = (code: ResolutionCode): number => infoOf(code)?.seconds ?? 60
