import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { toast } from '@ui/toast-manager'

import { accountCopy, authErrorMessage } from '../copy'
import { isCeremonyCancelled } from '../engine/passkeys'

const ROOT = 'account'

export const accountErrorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	const known = Object.entries(accountCopy.errors).find(([key]) => key === code)
	return known ? known[1] : authErrorMessage(code)
}

export const useAccountQuery = <T>(key: string, fn: () => Promise<T>) =>
	useQuery({ queryKey: [ROOT, key], queryFn: fn, retry: false, staleTime: 10_000 })

export const useAccountMutation = <Args, Result>(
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
		},
		onError: (error) => {
			if (!isCeremonyCancelled(error)) toast.error(accountErrorMessage(error))
		},
	})
}
