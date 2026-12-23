import { createFileRoute } from '@tanstack/react-router'

import { ServiceAccountPage } from '#/access'
import { requirePermission } from '#/auth'

const Page = () => {
	const { accountId } = Route.useParams()
	return <ServiceAccountPage accountId={accountId} />
}
export const Route = createFileRoute('/_app/admin/access/service-accounts/$accountId')({
	staticData: { titleKey: 'adminServiceAccount' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_integrations'),
	component: Page,
})
