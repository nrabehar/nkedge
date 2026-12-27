import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorCode, apiErrorDetail } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { aiApi, type ModelsLookup } from '../api/ai-api'
import { aiCopy } from '../copy'

const ROOT = 'ai'

export const aiKeys = {
	root: [ROOT],
	providers: [ROOT, 'providers'],
	purposes: [ROOT, 'purposes'],
	calls: (purpose: string) => [ROOT, 'calls', purpose],
	secrets: [ROOT, 'secrets'],
	settings: [ROOT, 'settings'],
} as const

export const aiErrorMessage = (error: unknown): string => {
	const code = apiErrorCode(error)
	if (code && aiCopy.errors[code]) return aiCopy.errors[code]
	return apiErrorDetail(error) ?? aiCopy.genericError
}

export const useProviders = () =>
	useQuery({
		queryKey: aiKeys.providers,
		queryFn: aiApi.providers,
		enabled: useCan('manage_ai'),
		refetchInterval: 5000,
		retry: false,
	})

export const usePurposes = () =>
	useQuery({
		queryKey: aiKeys.purposes,
		queryFn: aiApi.purposes,
		enabled: useCan('manage_ai'),
		refetchInterval: 30_000,
		retry: false,
	})

export const useCalls = (purpose: string) =>
	useQuery({
		queryKey: aiKeys.calls(purpose),
		queryFn: () => aiApi.calls(purpose === '' ? undefined : purpose),
		enabled: useCan('manage_ai'),
		refetchInterval: 30_000,
		retry: false,
	})

export const useSecrets = () =>
	useQuery({
		queryKey: aiKeys.secrets,
		queryFn: aiApi.secrets,
		enabled: useCan('manage_ai'),
		retry: false,
	})

export const useAiSettings = () =>
	useQuery({
		queryKey: aiKeys.settings,
		queryFn: aiApi.settings,
		enabled: useCan('manage_ai'),
		retry: false,
	})

export const useModels = (lookup: ModelsLookup | undefined) =>
	useQuery({
		queryKey: ['ai-models', lookup],
		queryFn: lookup ? () => aiApi.models(lookup) : skipToken,
		gcTime: 0,
		staleTime: Infinity,
		refetchOnWindowFocus: false,
		retry: false,
	})

export const useAiMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	options: { success?: string; quiet?: boolean } = {},
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async () => {
			if (options.success) toast.success(options.success)
			await client.invalidateQueries({ queryKey: aiKeys.root })
		},
		onError: (error) => {
			if (!options.quiet) toast.error(aiErrorMessage(error))
		},
	})
}
