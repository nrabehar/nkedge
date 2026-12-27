import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'

import { apiErrorCode, apiErrorDetail } from '$api/api-error'
import { toast } from '@ui/toast-manager'

import { notificationsCopy as copy } from '../copy'

export const notificationsError = (error: unknown): string => {
	const code = apiErrorCode(error)
	if (code === 'sending_failed')
		return copy.reasons[apiErrorDetail(error) ?? ''] ?? copy.genericError
	return (code && copy.errors[code]) || copy.genericError
}

export const useNotificationsMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	options: { refresh: QueryKey; success?: string; quiet?: boolean },
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async () => {
			if (options.success) toast.success(options.success)
			await client.invalidateQueries({ queryKey: options.refresh })
		},
		onError: (error) => {
			if (!options.quiet) toast.error(notificationsError(error))
		},
	})
}
