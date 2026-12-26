import type { Bar } from '../../engine/bar'
import type { ChartType } from '../layer-types'

export const tailGrowth = (
	previous: readonly Bar[],
	bars: readonly Bar[],
	type: ChartType,
): 0 | 1 | undefined => {
	const last = bars.at(-1)
	const before = previous.at(-1)
	if (!last || !before || type === 'heikin') return undefined
	const grew = bars.length - previous.length
	if (grew !== 0 && grew !== 1) return undefined
	if (bars[0]?.time !== previous[0]?.time) return undefined
	const anchor = grew === 0 ? last : bars[bars.length - 2]
	if (anchor?.time !== before.time) return undefined
	return grew
}
