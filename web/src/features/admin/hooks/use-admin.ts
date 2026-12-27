import { workspaceApi } from '@/shared/workspace'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { operationsApi } from '../api/operations-api'
import { resolutionOrder } from '../engine/collection'
import { CELL_BARS } from '../engine/signal'
import { adminCopy } from '../copy'

const ROOT = 'admin'
const SIGNAL = 'admin-signal'
const HISTORY_BARS = 168

export const useErrorMessage = () => {
	const errors = adminCopy.errors
	return (error: unknown): string => {
		const code = apiErrorCode(error)
		const known = Object.entries(errors).find(([key]) => key === code)
		return known ? known[1] : errors.generic
	}
}

export const useAdminQuery = <T>(
	key: string,
	fn: () => Promise<T>,
	enabled = true,
	refetchInterval: number | false = false,
) => {
	const query = useQuery({
		queryKey: [ROOT, key],
		queryFn: fn,
		enabled,
		refetchInterval,
		retry: false,
		staleTime: 10_000,
	})
	return query
}

export const useProviders = () => useAdminQuery('providers', adminApi.providers)
export const useSources = () => useAdminQuery('sources', adminApi.sources)
export const useSecrets = () => {
	const manage = useCan('manage_secrets')
	const sources = useCan('manage_sources')
	return useAdminQuery('secrets', adminApi.secrets, manage || sources)
}
export const useTargets = () =>
	useAdminQuery('targets', adminApi.targets, useCan('view_monitor'), 60_000)
export const useStorage = () => useAdminQuery('storage', adminApi.storage, useCan('view_monitor'))
export const useOperations = () =>
	useAdminQuery('operations', operationsApi.overview, useCan('view_monitor'), 15_000)
export const useWorkspaceSettings = () => useAdminQuery('workspace-settings', workspaceApi.settings)
export const useAdminInstruments = () => useAdminQuery('instruments', adminApi.instruments)

export const useResolutionOrder = () => {
	const sources = useSources()
	const providers = useProviders()
	const resolutions = new Map(
		(sources.data ?? []).map((source) => {
			const provider = providers.data?.find((item) => item.type === source.provider)
			return [source.name, provider ? [...provider.live, ...provider.resolutions] : undefined]
		}),
	)
	return resolutionOrder((source) => resolutions.get(source))
}

export const useResolutionSeconds = () => {
	const resolutions = useQuery({
		queryKey: [SIGNAL, 'resolutions'],
		queryFn: adminApi.resolutions,
		staleTime: Number.POSITIVE_INFINITY,
	})
	const seconds = new Map((resolutions.data ?? []).map((item) => [item.code, item.seconds]))
	return (code: string) => seconds.get(code)
}

export const useCloses = (instrument: string, resolution: string, limit: number) =>
	useQuery({
		queryKey: [SIGNAL, instrument, resolution, limit],
		queryFn: () => adminApi.closes(instrument, resolution, limit),
		staleTime: 30_000,
		refetchInterval: 60_000,
		retry: false,
	})

export const useHistory = (target: { instrumentId: string; resolution: string } | undefined) =>
	useQuery({
		queryKey: [SIGNAL, 'history', target?.instrumentId, target?.resolution],
		queryFn: () =>
			adminApi.history(target?.instrumentId ?? '', target?.resolution ?? '', HISTORY_BARS),
		enabled: target !== undefined,
		staleTime: 30_000,
		refetchInterval: 60_000,
		retry: false,
	})

export const useSignal = (targetId: string) => {
	const signals = useQuery({
		queryKey: [SIGNAL, 'all', CELL_BARS],
		queryFn: () => adminApi.signals(CELL_BARS),
		staleTime: 30_000,
		refetchInterval: 60_000,
		retry: false,
	})
	return { data: signals.data?.get(targetId), isError: signals.isError }
}

export const useRemoteInstruments = (sourceId: string | undefined, query: string) =>
	useAdminQuery(
		`remote:${sourceId ?? ''}:${query}`,
		() => adminApi.remoteInstruments(sourceId ?? '', query),
		sourceId !== undefined,
	)

export const useAdminMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	options: { success?: (result: Result) => string | undefined } = {},
) => {
	const client = useQueryClient()
	const message = useErrorMessage()
	return useMutation({
		mutationFn: fn,
		onSuccess: async (result) => {
			const text = options.success?.(result)
			if (text) toast.success(text)
			await client.invalidateQueries({ queryKey: [ROOT] })
		},
		onError: (error) => {
			toast.error(message(error))
		},
	})
}
