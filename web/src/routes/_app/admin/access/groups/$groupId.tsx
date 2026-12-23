import { createFileRoute } from '@tanstack/react-router'

import { GroupPage } from '#/access'
import { requirePermission } from '#/auth'

const Page = () => {
	const { groupId } = Route.useParams()
	return <GroupPage groupId={groupId} />
}
export const Route = createFileRoute('/_app/admin/access/groups/$groupId')({
	staticData: { titleKey: 'adminGroup' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'open_admin'),
	component: Page,
})
