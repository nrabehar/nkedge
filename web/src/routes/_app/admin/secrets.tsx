import { createFileRoute } from '@tanstack/react-router'

import { SecretsPage } from '#/admin'

export const Route = createFileRoute('/_app/admin/secrets')({
	staticData: { titleKey: 'adminSecrets' },
	component: SecretsPage,
})
