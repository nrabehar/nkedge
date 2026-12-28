import { useQuery } from '@tanstack/react-query'

import { marketApi } from '../api/market-api'

import { notificationKeys } from './notification-keys'

export const useMarkets = () =>
	useQuery({
		queryKey: notificationKeys.markets,
		queryFn: marketApi.markets,
		staleTime: 300_000,
	})

export const useLastPrice = (instrumentId: string) =>
	useQuery({
		queryKey: notificationKeys.lastPrice(instrumentId),
		queryFn: () => marketApi.lastPrice(instrumentId),
		enabled: instrumentId !== '',
		staleTime: 15_000,
		retry: false,
	})
