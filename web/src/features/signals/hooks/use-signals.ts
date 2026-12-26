import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { signalsApi } from '../api/signals-api'
import { signalsCopy } from '../copy'

const ROOT = 'signals'

export const signalKeys = {
	root: [ROOT],
	list: [ROOT, 'list'],
	tracks: [ROOT, 'tracks'],
	models: [ROOT, 'models'],
	strategies: [ROOT, 'strategies'],
	settings: [ROOT, 'settings'],
} as const

const useSignalsQuery = <T>(key: readonly string[], fn: () => Promise<T>, enabled: boolean) =>
	useQuery({ queryKey: key, queryFn: fn, enabled, retry: false, staleTime: 30_000 })

export const useSignalList = () =>
	useSignalsQuery(signalKeys.list, signalsApi.signals, useCan('use_signals'))
export const useTracks = () =>
	useSignalsQuery(signalKeys.tracks, signalsApi.tracks, useCan('use_signals'))
export const useModels = () =>
	useSignalsQuery(signalKeys.models, signalsApi.models, useCan('manage_signals'))
export const useStrategies = () =>
	useSignalsQuery(signalKeys.strategies, signalsApi.strategies, useCan('manage_signals'))
export const useSignalSettings = () =>
	useSignalsQuery(signalKeys.settings, signalsApi.settings, useCan('manage_signals'))

export const errorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	return (code && signalsCopy.errors[code]) || signalsCopy.genericError
}

export const useSignalsMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	options: { success?: string; onError?: (error: unknown) => boolean } = {},
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async () => {
			if (options.success) toast.success(options.success)
			await client.invalidateQueries({ queryKey: signalKeys.root })
		},
		onError: (error) => {
			if (options.onError?.(error)) return
			toast.error(errorMessage(error))
		},
	})
}
