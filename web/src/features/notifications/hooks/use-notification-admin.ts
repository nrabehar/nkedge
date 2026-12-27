import { useQuery } from '@tanstack/react-query'

import { notificationAdminApi } from '../api/notification-admin-api'

import { notificationKeys } from './notification-keys'

export const useNotificationSettings = () =>
	useQuery({
		queryKey: notificationKeys.adminSettings,
		queryFn: notificationAdminApi.settings,
	})

export const useSenders = () =>
	useQuery({ queryKey: notificationKeys.adminSenders, queryFn: notificationAdminApi.senders })
