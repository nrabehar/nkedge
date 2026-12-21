import { useQuery } from '@tanstack/react-query'

import { fetchInstrument, fetchInstrumentDetails, fetchInstruments } from '../api/chart-api'

export const useInstrumentSearch = (query: string) =>
	useQuery({
		queryKey: ['instruments', query],
		queryFn: () => fetchInstruments(query),
		staleTime: 60_000,
		placeholderData: (previous) => previous,
	})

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
