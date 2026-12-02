import { createFileRoute } from '@tanstack/react-router'

import { HomePage } from '#/home'

export const Route = createFileRoute('/_app/')({
	staticData: { titleKey: 'home' },
	component: HomePage,
})
