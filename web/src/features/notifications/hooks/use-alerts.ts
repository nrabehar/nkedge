import { useQuery } from '@tanstack/react-query'

import { alertsApi } from '../api/alerts-api'
import { notificationsCopy as copy } from '../copy'

import { notificationKeys } from './notification-keys'
import { useNotificationsMutation } from './use-notifications-mutation'

const refresh = notificationKeys.alerts

export const useAlerts = (instrumentId?: string) =>
	useQuery({
		queryKey: notificationKeys.alertList(instrumentId),
		queryFn: () => alertsApi.list(instrumentId),
		staleTime: 30_000,
	})

export const useAlertOptions = () =>
	useQuery({
		queryKey: notificationKeys.alertOptions,
		queryFn: alertsApi.options,
		staleTime: 60_000,
	})

export const useCreateAlert = (options: { quiet?: boolean } = {}) =>
	useNotificationsMutation(alertsApi.create, {
		refresh,
		success: copy.alerts.created,
		...options,
	})

export const useUpdateAlert = (options: { quiet?: boolean; success?: string } = {}) =>
	useNotificationsMutation(alertsApi.update, { refresh, ...options })

export const useRemoveAlert = () =>
	useNotificationsMutation(alertsApi.remove, { refresh, success: copy.alerts.removed })

export const useRemoveAlerts = () =>
	useNotificationsMutation(alertsApi.removeMany, { refresh, success: copy.alerts.removed })

export const useImportAlerts = () =>
	useNotificationsMutation(alertsApi.importMany, { refresh, quiet: true })
