import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { NOTIFICATION_TABS, NotificationsPage } from '#/notifications'

const searchSchema = z.object({
	tab: z.enum(NOTIFICATION_TABS).catch('inbox').default('inbox'),
})

const NotificationsRoute = () => <NotificationsPage tab={Route.useSearch().tab} />

export const Route = createFileRoute('/_app/notifications')({
	staticData: { titleKey: 'notifications' },
	validateSearch: searchSchema,
	component: NotificationsRoute,
})
