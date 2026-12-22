import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { useAdminCopy } from '../locales'

const ROOT = 'admin'

export const useErrorMessage = () => {
	const { errors } = useAdminCopy()
	return (error: unknown): string => {
		const code = apiErrorCode(error)
		const known = Object.entries(errors).find(([key]) => key === code)
		return known ? known[1] : errors.generic
	}
}

export const useAdminQuery = <T>(key: string, fn: () => Promise<T>, enabled = true) => {
	const query = useQuery({
		queryKey: [ROOT, key],
		queryFn: fn,
		enabled,
		retry: false,
		staleTime: 10_000,
	})
	return query
}

export const useProviders = () => useAdminQuery('providers', adminApi.providers)
export const useSources = () => useAdminQuery('sources', adminApi.sources)
export const useSecrets = () => useAdminQuery('secrets', adminApi.secrets)
export const useTargets = () => useAdminQuery('targets', adminApi.targets)
export const useAdminInstruments = () => useAdminQuery('instruments', adminApi.instruments)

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
