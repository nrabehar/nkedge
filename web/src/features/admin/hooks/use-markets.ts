import { useQuery } from '@tanstack/react-query'

import { useCan } from '#/auth'

import { adminApi, type AdminTarget } from '../api/admin-api'
import { groupTargets } from '../engine/collection'
import { chartTarget, preferredResolution } from '../engine/market'
import { useAdminInstruments, useResolutionOrder, useTargets } from './use-admin'

export type Market = {
	id: string
	symbol: string
	name: string
	type: string
	target?: { instrumentId: string; resolution: string } | undefined
	series?: readonly AdminTarget[]
	coveredTo?: Date | null | undefined
}

const useCollectedMarkets = (): Market[] => {
	const targets = useTargets()
	const instruments = useAdminInstruments()
	const order = useResolutionOrder()
	return groupTargets(targets.data ?? [], order).map((group) => {
		const info = instruments.data?.find((item) => item.id === group.instrumentId)
		const target = chartTarget(group.targets)
		return {
			id: group.instrumentId,
			symbol: group.symbol,
			name: info?.name ?? group.source,
			type: info?.type ?? '',
			target,
			series: group.targets,
			coveredTo: target?.coveredTo,
		}
	})
}

const useVisibleMarkets = (enabled: boolean): Market[] => {
	const shared = { enabled, staleTime: 60_000, retry: false }
	const markets = useQuery({
		queryKey: ['markets'],
		queryFn: () => adminApi.markets(),
		...shared,
	})
	const resolutions = useQuery({
		queryKey: ['markets', 'resolutions'],
		queryFn: () => adminApi.resolutions(),
		...shared,
	})
	const resolution = preferredResolution((resolutions.data ?? []).map((item) => item.code))
	return (markets.data ?? []).map((market) => ({
		...market,
		target: resolution ? { instrumentId: market.id, resolution } : undefined,
	}))
}

export const useMarkets = (): Market[] => {
	const monitors = useCan('view_monitor')
	const collected = useCollectedMarkets()
	const visible = useVisibleMarkets(!monitors)
	return (monitors ? collected : visible).toSorted(
		(a, b) =>
			Number(b.target !== undefined) - Number(a.target !== undefined) ||
			a.symbol.localeCompare(b.symbol),
	)
}
