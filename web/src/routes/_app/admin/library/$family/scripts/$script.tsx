import { createFileRoute } from '@tanstack/react-router'

import { ScriptPage } from '#/admin'

const ScriptRoute = () => {
	const { family, script } = Route.useParams()
	return <ScriptPage key={`${family}/${script}`} family={family} script={script} />
}

export const Route = createFileRoute('/_app/admin/library/$family/scripts/$script')({
	staticData: { titleKey: 'adminLibrary' },
	component: ScriptRoute,
})
