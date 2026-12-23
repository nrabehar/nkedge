import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { LoginPage, sessionQuery } from '#/auth'
import { safeReturnPath } from '#/auth/engine/return-path'

const searchSchema = z.object({
	return_to: z.string().max(500).optional(),
	error: z.string().max(80).optional(),
})

const LoginRoute = () => {
	usePageTitle()
	const search = Route.useSearch()
	return <LoginPage returnTo={search.return_to} error={search.error} />
}

export const Route = createFileRoute('/login')({
	staticData: { titleKey: 'login' },
	validateSearch: searchSchema,
	beforeLoad: async ({ context, search }) => {
		const session = await context.queryClient.ensureQueryData(sessionQuery)
		if (session.principal?.type === 'user') {
			throw redirect({ href: safeReturnPath(search.return_to) })
		}
	},
	component: LoginRoute,
})
