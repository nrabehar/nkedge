import { createFileRoute } from '@tanstack/react-router'

import { LibraryPage } from '#/admin'

export const Route = createFileRoute('/_app/admin/library/')({
	staticData: { titleKey: 'adminLibrary' },
	component: LibraryPage,
})
