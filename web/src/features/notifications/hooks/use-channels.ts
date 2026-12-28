import { useQuery } from '@tanstack/react-query'

import { channelsApi } from '../api/channels-api'
import { notificationsCopy as copy } from '../copy'

import { notificationKeys } from './notification-keys'
import { useNotificationsMutation } from './use-notifications-mutation'

const refresh = notificationKeys.channels
const CHAT_POLL_MS = 2500

export const useChannels = () =>
	useQuery({
		queryKey: notificationKeys.channelList,
		queryFn: channelsApi.list,
		staleTime: 30_000,
	})

export const useChannelOptions = () =>
	useQuery({
		queryKey: notificationKeys.channelOptions,
		queryFn: channelsApi.options,
		staleTime: 30_000,
	})

export const useTelegramChat = (code: string | undefined) =>
	useQuery({
		queryKey: [...notificationKeys.channels, 'telegram', code],
		queryFn: () => channelsApi.telegramChat(code ?? ''),
		enabled: code !== undefined,
		refetchInterval: (query) => (query.state.data?.chat ? false : CHAT_POLL_MS),
		retry: false,
	})

export const useCreateChannel = () =>
	useNotificationsMutation(channelsApi.create, {
		refresh,
		success: copy.channels.added,
		quiet: true,
	})
export const useUpdateChannel = () => useNotificationsMutation(channelsApi.update, { refresh })
export const useRemoveChannel = () =>
	useNotificationsMutation(channelsApi.remove, { refresh, success: copy.channels.removed })
export const useTestChannel = () =>
	useNotificationsMutation(channelsApi.testSaved, { refresh, quiet: true })
