import { createFileRoute } from '@tanstack/react-router'

import { SignInPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/sign-in')({
	staticData: { titleKey: 'adminSignIn' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'administer_platform'),
	component: SignInPage,
})
