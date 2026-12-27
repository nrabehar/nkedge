import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode, apiErrorDetail } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { fundamentalsApi, type DocumentsFilter, type EventsFilter } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { releaseWindow } from '../engine/bias-format'
import { isBusy } from '../engine/run-feedback'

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
	connectors: [ROOT, 'connectors'],
	secrets: [ROOT, 'secrets'],
	macroSettings: [ROOT, 'macro-settings'],
	storage: [ROOT, 'storage'],
	data: [ROOT, 'data'],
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
			return fundamentalsApi.events({ subjects: key, from, to, minImportance: 2, limit: 200 })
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

export const useSources = () =>
	useQuery({
		queryKey: fundamentalsKeys.sources,
		queryFn: fundamentalsApi.sources,
		enabled: useCan('manage_fundamentals'),
		retry: false,
		refetchInterval: (query) => (query.state.data?.some(isBusy) ? 2000 : 30_000),
	})

export const useSecrets = () => useAdminQuery(fundamentalsKeys.secrets, fundamentalsApi.secrets)

export const useConnectors = () =>
	useAdminQuery(fundamentalsKeys.connectors, fundamentalsApi.connectors)

export const useMacroSettings = () =>
	useAdminQuery(fundamentalsKeys.macroSettings, fundamentalsApi.macroSettings)

export const useStorage = () => useAdminQuery(fundamentalsKeys.storage, fundamentalsApi.storage)

const useDataQuery = <T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) =>
	useQuery({
		queryKey: [...fundamentalsKeys.data, ...key],
		queryFn: fn,
		enabled: useCan('use_fundamentals') && enabled,
		retry: false,
		placeholderData: keepPreviousData,
		staleTime: 15_000,
	})

export const useEventsData = (filter: EventsFilter) =>
	useDataQuery(['events', filter], () => fundamentalsApi.events(filter))

export const useSeriesData = (sourceId: string | undefined) =>
	useDataQuery(['series', sourceId], () => fundamentalsApi.series(sourceId))

export const useObservations = (seriesId: string | undefined) =>
	useDataQuery(
		['observations', seriesId],
		() => fundamentalsApi.observations(seriesId ?? ''),
		seriesId !== undefined,
	)

export const useDocumentsData = (filter: DocumentsFilter) =>
	useDataQuery(['documents', filter], () => fundamentalsApi.documents(filter))

export const useDocument = (id: string | undefined) =>
	useDataQuery(['document', id], () => fundamentalsApi.document(id ?? ''), id !== undefined)
export const useValidations = () =>
	useAdminQuery(fundamentalsKeys.validations, fundamentalsApi.validations)
export const useBiasSettings = () =>
	useAdminQuery(fundamentalsKeys.settings, fundamentalsApi.biasSettings)

export const errorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	return (
		(code && fundamentalsCopy.errors[code]) ||
		apiErrorDetail(error) ||
		fundamentalsCopy.genericError
	)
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
