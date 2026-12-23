import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { toast } from '@ui/toast-manager'

import { accessCopy } from '../copy'

const ROOT = 'access'

export const accessErrorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	const known = Object.entries(accessCopy.errors).find(([key]) => key === code)
	return known ? known[1] : accessCopy.errors.generic
}

export const useAccessQuery = <T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) =>
	useQuery({ queryKey: [ROOT, ...key], queryFn: fn, enabled, retry: false, staleTime: 10_000 })

export const useAccessMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	success?: (result: Result) => string | undefined,
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async (result) => {
			const text = success?.(result)
			if (text) toast.success(text)
			await client.invalidateQueries({ queryKey: [ROOT] })
			await client.invalidateQueries({ queryKey: ['auth'] })
			await client.invalidateQueries({ queryKey: ['admin'] })
		},
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
}
