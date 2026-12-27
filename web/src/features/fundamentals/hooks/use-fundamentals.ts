import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { fundamentalsApi } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { releaseWindow } from '../engine/bias-format'

const ROOT = 'fundamentals'
const LIVE_MS = 30_000

export const fundamentalsKeys = {
	root: [ROOT],
	board: [ROOT, 'board'],
	instrument: (id: string) => [ROOT, 'instrument', id],
	events: (subjects: string) => [ROOT, 'events', subjects],
	sources: [ROOT, 'sources'],
	validations: [ROOT, 'validations'],
	settings: [ROOT, 'settings'],
	providers: [ROOT, 'providers'],
} as const

export const useBiasBoard = () =>
	useQuery({
		queryKey: fundamentalsKeys.board,
		queryFn: fundamentalsApi.board,
		enabled: useCan('use_fundamentals'),
		refetchInterval: LIVE_MS,
		retry: false,
	})

export const useInstrumentBias = (id: string | undefined) =>
	useQuery({
		queryKey: fundamentalsKeys.instrument(id ?? ''),
		queryFn: () => fundamentalsApi.instrument(id ?? ''),
		enabled: useCan('use_fundamentals') && id !== undefined,
		refetchInterval: LIVE_MS,
		retry: false,
	})

export const useReleases = (subjects: string[]) => {
	const key = subjects.toSorted().join(',')
	return useQuery({
		queryKey: fundamentalsKeys.events(key),
		queryFn: () => {
			const { from, to } = releaseWindow(Date.now())
			return fundamentalsApi.events(key, from, to)
		},
		enabled: useCan('use_fundamentals') && key.length > 0,
		refetchInterval: LIVE_MS,
		retry: false,
	})
}

const useAdminQuery = <T>(key: readonly string[], fn: () => Promise<T>) =>
	useQuery({
		queryKey: key,
		queryFn: fn,
		enabled: useCan('manage_fundamentals'),
		retry: false,
		staleTime: 15_000,
	})

export const useSources = () => useAdminQuery(fundamentalsKeys.sources, fundamentalsApi.sources)
export const useValidations = () =>
	useAdminQuery(fundamentalsKeys.validations, fundamentalsApi.validations)
export const useBiasSettings = () =>
	useAdminQuery(fundamentalsKeys.settings, fundamentalsApi.biasSettings)
export const useProviders = () =>
	useAdminQuery(fundamentalsKeys.providers, fundamentalsApi.providers)

const errorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	return (code && fundamentalsCopy.errors[code]) || fundamentalsCopy.genericError
}

export const useFundamentalsMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	success?: string,
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async () => {
			if (success) toast.success(success)
			await client.invalidateQueries({ queryKey: fundamentalsKeys.root })
		},
		onError: (error) => toast.error(errorMessage(error)),
	})
}
