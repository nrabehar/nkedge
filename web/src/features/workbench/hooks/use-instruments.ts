import { useQuery } from '@tanstack/react-query'

import { fetchInstrument, fetchInstrumentDetails, fetchInstruments } from '../api/chart-api'
import { useChartSettings } from '../state/chart-settings-store'

import { useChartLimits, within } from './use-chart-limits'

export const useInstrumentSearch = (query: string) => {
	const wanted = useChartSettings().data.searchResults
	const limit = within(wanted, useChartLimits()?.instruments.max)
	return useQuery({
		queryKey: ['instruments', query, limit],
		queryFn: () => fetchInstruments(query, limit),
		staleTime: 60_000,
		placeholderData: (previous) => previous,
	})
}

export const useInstrument = (id: string | undefined) =>
	useQuery({
		queryKey: ['instrument', id],
		queryFn: () => fetchInstrument(id ?? ''),
		enabled: id !== undefined,
		staleTime: 5 * 60_000,
	})

export const useInstrumentDetails = (id: string | undefined) =>
	useQuery({
		queryKey: ['instrument-details', id],
		queryFn: () => fetchInstrumentDetails(id ?? ''),
		enabled: id !== undefined,
		staleTime: 60_000,
		retry: false,
	})

export type MarketStatus = 'open' | 'closed' | 'unknown'
