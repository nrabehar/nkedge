import { healthOf, silenceOf, useTargets } from '#/admin'
import { providerStatus, useAiProviders } from '#/ai'
import { useCan } from '#/auth'
import { useMacroSources } from '#/fundamentals'
import {
	groupCounts,
	isActiveSignal,
	useSignalList,
	useSignalModels,
	useSignalStrategies,
	useSignalTracks,
	trustState,
} from '#/signals'

import { headlineOf, issuesOf, stagesOf } from '../engine/desk'

const TROUBLED: ReadonlySet<string> = new Set(['failing', 'unstable', 'cooling'])

export const useDesk = (now: number) => {
	const canBuild = useCan('manage_signals')
	const targets = useTargets()
	const strategies = useSignalStrategies()
	const models = useSignalModels()
	const tracks = useSignalTracks()
	const signals = useSignalList()
	const macro = useMacroSources()
	const ai = useAiProviders()
	const queries = [targets, strategies, models, tracks, signals, macro, ai]

	const groups = tracks.data && groupCounts(tracks.data)
	const open = signals.data?.filter(isActiveSignal)
	const stages = canBuild
		? stagesOf({
				prices: targets.data?.filter((target) => target.enabled).length,
				strategies: strategies.data?.filter((strategy) => strategy.runnable).length,
				models: models.data?.filter((model) => model.enabled).length,
				markets: groups?.publishing,
				signals: open?.length,
			})
		: []
	const silence = targets.data && silenceOf(targets.data, now)
	const issues = issuesOf({
		silence,
		prices:
			silence === undefined && targets.data ? healthOf(targets.data).attention : undefined,
		markets: canBuild ? groups?.attention : undefined,
		macro: macro.data?.filter((source) => source.status === 'failing').length,
		ai: ai.data?.filter((provider) => TROUBLED.has(providerStatus(provider, now))).length,
	})
	const failed = queries.filter((query) => query.isError)

	return {
		trust: tracks.data && trustState(tracks.data),
		stages,
		issues,
		open,
		headline: headlineOf({
			loading: queries.some((query) => query.isLoading),
			failed: failed.length,
			issues,
			stages,
		}),
		failed: failed.length,
		retry: () => {
			for (const query of failed) void query.refetch()
		},
	}
}
