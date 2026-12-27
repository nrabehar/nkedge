import type { QueryClient } from '@tanstack/react-query'

import { watchWorkspace, workspace } from '@/shared/workspace'
import { accountOf, sessionQuery } from '#/auth'

export const bindWorkspace = (queryClient: QueryClient) => {
	const [scope, name] = sessionQuery.queryKey
	const follow = () => {
		const session = queryClient.getQueryData(sessionQuery.queryKey)
		if (session) workspace.connect(accountOf(session))
	}
	watchWorkspace()
	queryClient.getQueryCache().subscribe(({ type, query }) => {
		if (type !== 'updated') return
		if (query.queryKey[0] === scope && query.queryKey[1] === name) follow()
	})
}
