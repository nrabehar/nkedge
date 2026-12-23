import { useQuery } from '@tanstack/react-query'

import { fetchLimits } from '../api/chart-api'
import type { ChartLimits } from '../api/chart-api'

export const useChartLimits = (): ChartLimits | undefined =>
	useQuery({
		queryKey: ['chart-limits'],
		queryFn: fetchLimits,
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	}).data

export const within = (wanted: number, max: number | undefined): number =>
	max === undefined ? wanted : Math.min(wanted, max)
