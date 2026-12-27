import {
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
	type QueryClient,
} from '@tanstack/react-query'

import { toast } from '@ui/toast-manager'

import {
	notificationsApi,
	type InboxQuery,
	type Notification,
	type Preferences,
} from '../api/notifications-api'
import { notificationsCopy as copy } from '../copy'
import { withArrival, withRead, type InboxData } from '../engine/inbox-cache'

import { notificationKeys } from './notification-keys'
import { notificationsError, useNotificationsMutation } from './use-notifications-mutation'

const TODAY_LIMIT = 100

export const useInbox = (query: InboxQuery = {}) =>
	useInfiniteQuery({
		queryKey: notificationKeys.inbox(query),
		queryFn: ({ pageParam }) => notificationsApi.page(query, pageParam),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.next ?? undefined,
		staleTime: 60_000,
	})

const startOfToday = (): string => {
	const day = new Date()
	day.setHours(0, 0, 0, 0)
	return day.toISOString()
}

export const useTodaysTriggers = (instrumentId?: string) => {
	const inbox = useInbox({ since: startOfToday(), limit: TODAY_LIMIT })
	const items = (inbox.data?.pages ?? [])
		.flatMap((page) => page.items)
		.filter((item) => item.alertId !== null && item.type !== 'system')
		.filter((item) => !instrumentId || item.link?.includes(`market=${instrumentId}`))
	return { items, isPending: inbox.isPending, isError: inbox.isError }
}

const eachInbox = (
	client: QueryClient,
	change: (data: InboxData, query: InboxQuery) => InboxData,
): void => {
	for (const query of client.getQueryCache().findAll({ queryKey: notificationKeys.inboxes })) {
		client.setQueryData<InboxData>(query.queryKey, (data) =>
			data ? change(data, query.queryKey[2] as InboxQuery) : data,
		)
	}
}

export const addArrival = (client: QueryClient, item: Notification): void =>
	eachInbox(client, (data, query) => withArrival(data, query, item))

export const useMarkRead = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: ({ ids, read }: { ids: readonly string[] | 'all'; read: boolean }) =>
			notificationsApi.mark(ids === 'all' ? { read } : { ids, read }),
		onMutate: ({ ids, read }) => {
			const at = read ? new Date().toISOString() : null
			eachInbox(client, (data) => withRead(data, ids === 'all' ? ids : new Set(ids), at))
		},
		onError: async (error) => {
			toast.error(notificationsError(error))
			await client.invalidateQueries({ queryKey: notificationKeys.inboxes })
		},
	})
}

export const useRemoveNotification = () =>
	useNotificationsMutation(notificationsApi.remove, { refresh: notificationKeys.inboxes })

export const useClearRead = () =>
	useNotificationsMutation(notificationsApi.clearRead, {
		refresh: notificationKeys.inboxes,
		success: copy.inbox.cleared,
	})

export const usePreferences = () =>
	useQuery({
		queryKey: notificationKeys.preferences,
		queryFn: notificationsApi.preferences,
		staleTime: 60_000,
	})

export const useSavePreferences = (options: { success?: string } = {}) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: notificationsApi.savePreferences,
		onMutate: (patch: Partial<Preferences>) => {
			const before = client.getQueryData<Preferences>(notificationKeys.preferences)
			if (before) client.setQueryData(notificationKeys.preferences, { ...before, ...patch })
			return { before }
		},
		onSuccess: (saved) => {
			client.setQueryData(notificationKeys.preferences, saved)
			if (options.success) toast.success(options.success)
		},
		onError: (error, _patch, context) => {
			client.setQueryData(notificationKeys.preferences, context?.before)
			toast.error(notificationsError(error))
		},
	})
}

export const useDeliveries = (enabled: boolean) =>
	useQuery({
		queryKey: notificationKeys.deliveries,
		queryFn: notificationsApi.deliveries,
		enabled,
		refetchInterval: 10_000,
	})
