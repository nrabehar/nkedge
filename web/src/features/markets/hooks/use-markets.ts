import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { toast } from '@ui/toast-manager'

import { marketsApi, type ViewBody } from '../api/markets-api'
import type { Period, ScannerSettings, ScanQuery } from '../api/schemas'
import { marketsCopy as copy } from '../copy'

const ROOT = ['markets'] as const
const SLOW_MS = 10 * 60_000
const DEFAULT_REFRESH_MS = 60_000

export const useBoard = (period: Period) =>
	useQuery({
		queryKey: [...ROOT, 'board', period],
		queryFn: () => marketsApi.board(period),
		placeholderData: keepPreviousData,
		refetchInterval: (query) =>
			(query.state.data?.refreshSeconds ?? DEFAULT_REFRESH_MS / 1000) * 1000,
	})

export const useMarket = (id: string) =>
	useQuery({
		queryKey: [...ROOT, 'market', id],
		queryFn: () => marketsApi.market(id),
		refetchInterval: DEFAULT_REFRESH_MS,
	})

export const useComparison = () =>
	useQuery({
		queryKey: [...ROOT, 'comparison'],
		queryFn: marketsApi.comparison,
		refetchInterval: DEFAULT_REFRESH_MS,
	})

export const useScan = (query: ScanQuery, enabled: boolean) =>
	useQuery({
		queryKey: [...ROOT, 'scan', query.match, query.conditions],
		queryFn: () => marketsApi.search({ match: query.match, conditions: query.conditions }),
		enabled,
		placeholderData: keepPreviousData,
		refetchInterval: DEFAULT_REFRESH_MS,
	})

export const useViews = () =>
	useQuery({
		queryKey: [...ROOT, 'views'],
		queryFn: marketsApi.views,
		refetchInterval: DEFAULT_REFRESH_MS,
	})

export const useSaveView = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: ({ id, body }: { id: string | undefined; body: ViewBody }) =>
			id ? marketsApi.updateView(id, body) : marketsApi.createView(body),
		onSuccess: async () => {
			await client.invalidateQueries({ queryKey: [...ROOT, 'views'] })
			toast.success(copy.views.saved)
		},
	})
}

export const useRemoveView = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: marketsApi.removeView,
		onSuccess: () => toast.success(copy.views.removed),
		onSettled: () => client.invalidateQueries({ queryKey: [...ROOT, 'views'] }),
	})
}

export const useScannerSettings = (enabled: boolean) =>
	useQuery({
		queryKey: [...ROOT, 'settings'],
		queryFn: marketsApi.settings,
		enabled,
		staleTime: SLOW_MS,
	})

export const useSaveScannerSettings = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: (body: ScannerSettings) => marketsApi.saveSettings(body),
		onSuccess: (saved) => {
			client.setQueryData([...ROOT, 'settings'], saved)
			void client.invalidateQueries({ queryKey: ROOT })
			toast.success(copy.settings.saved)
		},
	})
}
