import { createFileRoute } from '@tanstack/react-router'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { InvitePage } from '#/auth'

const InviteRoute = () => {
	usePageTitle()
	const { code } = Route.useParams()
	return <InvitePage code={code} />
}

export const Route = createFileRoute('/invite/$code')({
	staticData: { titleKey: 'invite' },
	component: InviteRoute,
})
