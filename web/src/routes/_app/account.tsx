import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { ACCOUNT_TABS, AccountPage } from '#/auth'

const searchSchema = z.object({ tab: z.enum(ACCOUNT_TABS).catch('profile').default('profile') })

const AccountRoute = () => <AccountPage tab={Route.useSearch().tab} />

export const Route = createFileRoute('/_app/account')({
	staticData: { titleKey: 'account' },
	validateSearch: searchSchema,
	component: AccountRoute,
})
