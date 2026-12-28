import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { buildUrl } from '$api/http-client'
import { toast } from '@ui/toast-manager'

import { notificationSchema, type Preferences } from '../api/notifications-api'
import { chimeOnce, showsPopup } from '../engine/arrival'
import { localTimes } from '../engine/local-times'
import { openSharedStream } from '../engine/shared-stream'

import { notificationKeys } from './notification-keys'
import { addArrival } from './use-inbox'

const parse = (data: string) => {
	try {
		return notificationSchema.safeParse(JSON.parse(data)).data
	} catch {
		return undefined
	}
}

export const useNotificationStream = (): boolean => {
	const client = useQueryClient()
	const [lost, setLost] = useState(false)

	useEffect(() => {
		const refresh = (queryKey: readonly string[]) => void client.invalidateQueries({ queryKey })
		let opened = false
		const onOpen = () => {
			setLost(false)
			if (opened) {
				refresh(notificationKeys.inboxes)
				refresh(notificationKeys.alerts)
			}
			opened = true
		}
		const onArrival = (data: string) => {
			const item = parse(data)
			if (!item) return
			addArrival(client, item)
			const preferences = client.getQueryData<Preferences>(notificationKeys.preferences)
			if (!showsPopup(item, preferences)) return
			toast.show(item.title, localTimes(item.body, new Date()))
			if (preferences?.sound ?? true) chimeOnce(item.id)
		}
		const on: Readonly<Record<string, (data: string) => void>> = {
			open: onOpen,
			error: () => setLost(true),
			notification: onArrival,
			inbox: () => refresh(notificationKeys.inboxes),
			alerts: () => refresh(notificationKeys.alerts),
			channels: () => refresh(notificationKeys.channels),
		}
		return openSharedStream(
			buildUrl('/v1/notifications/stream'),
			['notification', 'inbox', 'alerts', 'channels'],
			({ name, data }) => on[name]?.(data),
		)
	}, [client])

	return lost
}
