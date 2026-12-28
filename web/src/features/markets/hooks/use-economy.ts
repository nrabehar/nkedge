import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { economyApi, NEWS_PAGE, type CalendarFilter } from '../api/economy-api'

const ROOT = ['economy-pages'] as const
const REFRESH_MS = 60_000

export const useCalendar = (filter: CalendarFilter, enabled = true) =>
	useQuery({
		queryKey: [...ROOT, 'calendar', filter],
		queryFn: () => economyApi.calendar(filter),
		enabled,
		placeholderData: keepPreviousData,
		refetchInterval: REFRESH_MS,
	})

export const useRelease = (id: string) =>
	useQuery({
		queryKey: [...ROOT, 'release', id],
		queryFn: () => economyApi.release(id),
		refetchInterval: REFRESH_MS,
	})

export const useNews = (subjects: string | undefined) =>
	useInfiniteQuery({
		queryKey: [...ROOT, 'news', subjects],
		queryFn: ({ pageParam }) => economyApi.news({ subjects, before: pageParam }),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) =>
			page.length < NEWS_PAGE ? undefined : page.at(-1)?.publishedAt,
		placeholderData: keepPreviousData,
	})
