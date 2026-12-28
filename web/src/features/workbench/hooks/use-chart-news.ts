import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useCan } from '#/auth'

import { fetchNews, fetchSubjects } from '../api/economy-api'
import type { Bar } from '../engine/bar'
import { uniqueNews } from '../engine/chart-news'
import type { NewsEvent } from '../engine/chart-news'
import { useChartSettings } from '../state/chart-settings-store'

const DAY = 86_400
const AHEAD = 3 * DAY
const LONGEST = 200 * DAY
const REFRESH_MS = 60_000

const iso = (seconds: number): string => new Date(seconds * 1000).toISOString()

export const useChartNews = (
	instrumentId: string | undefined,
	bars: readonly Bar[],
): readonly NewsEvent[] | undefined => {
	const allowed = useCan('use_fundamentals')
	const level = useChartSettings().scales.news
	const enabled = allowed && level !== 'off' && instrumentId !== undefined
	const subjects = useQuery({
		queryKey: ['chart-news-subjects', instrumentId],
		queryFn: () => fetchSubjects(instrumentId ?? ''),
		enabled,
		staleTime: 3_600_000,
		retry: false,
	}).data
	const first = bars[0]?.time
	const last = bars.at(-1)?.time
	const until = last === undefined ? undefined : Math.floor(last / DAY) * DAY + DAY + AHEAD
	const start =
		first === undefined || until === undefined
			? undefined
			: Math.max(Math.floor(first / DAY) * DAY, until - LONGEST)
	const minImportance = level === 'all' ? 2 : 3
	const news = useQuery({
		queryKey: ['chart-news', subjects, start, until, minImportance],
		queryFn: () =>
			fetchNews({
				subjects: (subjects ?? []).join(','),
				from: iso(start ?? 0),
				to: iso(until ?? 0),
				minImportance,
			}),
		enabled: enabled && !!subjects?.length && start !== undefined && until !== undefined,
		refetchInterval: REFRESH_MS,
		staleTime: REFRESH_MS / 2,
		placeholderData: keepPreviousData,
		retry: false,
	}).data
	return useMemo(() => (enabled && news ? uniqueNews(news) : undefined), [enabled, news])
}
