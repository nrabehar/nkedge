import type { ComponentType } from 'react'

import { NotificationBell } from '#/notifications'

export const HEADER_SLOTS: readonly { key: string; Slot: ComponentType }[] = [
	{ key: 'notifications', Slot: NotificationBell },
]
