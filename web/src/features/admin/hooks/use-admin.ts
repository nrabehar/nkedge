import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { apiErrorCode } from '$api/api-error'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { useAdminCopy } from '../locales'
import { setAdminToken, useAdminToken } from '../state/admin-token'

const ROOT = 'admin'

export const useErrorMessage = () => {
	const { errors } = useAdminCopy()
	return (error: unknown): string => {
		const code = apiErrorCode(error)
		const known = Object.entries(errors).find(([key]) => key === code)
		return known ? known[1] : errors.generic
	}
}

const useAdminQuery = <T>(key: string, fn: () => Promise<T>, enabled = true) => {
	const token = useAdminToken()
	const message = useErrorMessage()
	const query = useQuery({
		queryKey: [ROOT, key, token],
		queryFn: fn,
		enabled: enabled && token !== '',
		retry: false,
		staleTime: 10_000,
	})
	const { error } = query

	useEffect(() => {
		if (apiErrorCode(error) !== 'unauthorized' && apiErrorCode(error) !== 'admin_disabled')
			return
		toast.error(message(error))
		setAdminToken('')
	}, [error, message])

	return query
}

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
			if (apiErrorCode(error) === 'unauthorized') setAdminToken('')
		},
	})
}
