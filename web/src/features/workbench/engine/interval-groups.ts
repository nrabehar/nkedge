import {
	infoOf,
	nativeResolutions,
	orderOf,
	PRESET_CODES,
	resolutionCode,
	TICK_PRESETS,
} from './resolutions'
import type { ResolutionCode, ResolutionInfo, ResolutionUnit } from './resolutions'

export type IntervalGroup = 'ticks' | 'seconds' | 'minutes' | 'hours' | 'days'

export const GROUPS: readonly IntervalGroup[] = ['ticks', 'seconds', 'minutes', 'hours', 'days']

export const groupOf = (unit: ResolutionUnit): IntervalGroup =>
	unit === 'T'
		? 'ticks'
		: unit === 'S'
			? 'seconds'
			: unit === 'M'
				? 'minutes'
				: unit === 'H'
					? 'hours'
					: 'days'

const infosOf = (codes: readonly ResolutionCode[]): ResolutionInfo[] => {
	const seen = new Set<ResolutionCode>()
	const infos: ResolutionInfo[] = []
	for (const code of codes) {
		const info = infoOf(code)
		if (!info || !info.available || seen.has(info.code)) continue
		seen.add(info.code)
		infos.push(info)
	}
	return infos.toSorted((a, b) => orderOf(a) - orderOf(b))
}

export const barIntervals = (favorites: readonly ResolutionCode[]): ResolutionInfo[] =>
	infosOf(favorites)

export const menuGroups = (
	favorites: readonly ResolutionCode[],
): { group: IntervalGroup; items: ResolutionInfo[] }[] => {
	const all = infosOf([
		...TICK_PRESETS,
		...PRESET_CODES,
		...nativeResolutions.get().map((native) => native.code),
		...favorites,
	])
	return GROUPS.map((group) => ({
		group,
		items: all.filter((info) => groupOf(info.unit) === group),
	})).filter((entry) => entry.items.length > 0)
}

export const customInterval = (unit: ResolutionUnit, count: number): ResolutionCode | undefined => {
	if (!Number.isSafeInteger(count) || count < 1) return undefined
	const code = resolutionCode(unit, count)
	return infoOf(code)?.available ? code : undefined
}
