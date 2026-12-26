import type { BarsStatus } from '../../hooks/use-bars'
import type { ChartStateKind } from '../chart-state'

export const chartStateOf = (
	hasInstrument: boolean,
	status: BarsStatus,
	barCount: number,
): ChartStateKind | undefined => {
	if (!hasInstrument) return 'choose'
	if (status === 'loading' && barCount === 0) return 'loading'
	if (status === 'error') return 'error'
	if (status === 'ready' && barCount === 0) return 'empty'
	return undefined
}
