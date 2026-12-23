import { createFileRoute } from '@tanstack/react-router'

import { UserPage } from '#/access'
import { requirePermission } from '#/auth'

const Page = () => {
	const { userId } = Route.useParams()
	return <UserPage userId={userId} />
}
export const Route = createFileRoute('/_app/admin/access/users/$userId')({
	staticData: { titleKey: 'adminUser' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'open_admin'),
	component: Page,
})
