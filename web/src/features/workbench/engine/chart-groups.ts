import type { ChartKind } from '../state/workbench-state'

export const CHART_GROUPS: readonly (readonly ChartKind[])[] = [
	['bars', 'candles', 'hollow', 'highlow', 'columns'],
	['line', 'markers', 'stepline'],
	['area', 'baseline'],
	['heikin', 'renko', 'linebreak', 'range', 'kagi', 'pointfigure'],
]
