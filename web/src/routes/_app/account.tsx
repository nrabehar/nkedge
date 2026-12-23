import { createFileRoute } from '@tanstack/react-router'

import { AccountPage } from '#/auth'

export const Route = createFileRoute('/_app/account')({
	staticData: { titleKey: 'account' },
	component: AccountPage,
})
