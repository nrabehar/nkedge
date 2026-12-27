import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiErrorDetail } from '$api/api-error'
import { useCan } from '#/auth'
import { toast } from '@ui/toast-manager'

import { analysisApi } from '../api/analysis-api'
import { analysisCopy } from '../copy'

const ROOT = ['analysis']
const TESTING_MS = 5000
const LIVE_MS = 60_000

export const useAnalysis = (instrumentId: string | undefined) =>
	useQuery({
		queryKey: [...ROOT, 'market', instrumentId],
		queryFn: () => analysisApi.market(instrumentId ?? ''),
		enabled: instrumentId !== undefined,
		select: (reply) => reply.analysis,
		refetchInterval: (query) => {
			const analysis = query.state.data?.analysis
			return analysis && !analysis.proof && analysis.missing.length === 0
				? TESTING_MS
				: LIVE_MS
		},
		retry: false,
	})

export const useAnalysisSettings = () =>
	useQuery({
		queryKey: [...ROOT, 'settings'],
		queryFn: analysisApi.settings,
		enabled: useCan('manage_signals'),
		retry: false,
	})

export const useSaveAnalysisSettings = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: analysisApi.saveSettings,
		onSuccess: async () => {
			toast.success(analysisCopy.settings.saved)
			await client.invalidateQueries({ queryKey: ROOT })
		},
		onError: (error) => toast.error(apiErrorDetail(error) ?? analysisCopy.failed),
	})
}
