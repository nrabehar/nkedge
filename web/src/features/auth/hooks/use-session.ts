import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'

import { AccessDeniedError } from '$/access-denied'

import { actionName } from '../engine/plain-access'
import { authApi, type Session } from '../api/auth-api'

export const SESSION_KEY = ['auth', 'session'] as const

export const sessionQuery = queryOptions({
	queryKey: SESSION_KEY,
	queryFn: authApi.session,
	staleTime: 30_000,
	retry: false,
})

export const accountOf = ({ principal }: Session): string | null => {
	if (!principal) return null
	switch (principal.type) {
		case 'user':
			return `user:${principal.user.id}`
		case 'service_account':
			return `service_account:${principal.id}`
		case 'dev':
			return 'dev'
	}
}

export const useSession = () => useQuery(sessionQuery)

export const hasPermission = (session: Session | undefined, permission: string): boolean =>
	session?.permissions.includes(permission) ?? false

export const useCan = (permission: string): boolean => hasPermission(useSession().data, permission)

export const requireSession = async (queryClient: QueryClient, href: string): Promise<Session> => {
	const session = await queryClient.ensureQueryData(sessionQuery)
	if (!session.principal) {
		throw redirect({ to: '/login', search: { return_to: href } })
	}
	return session
}

export const requirePermission = async (
	queryClient: QueryClient,
	href: string,
	...anyOf: readonly string[]
): Promise<Session> => {
	const session = await requireSession(queryClient, href)
	if (!anyOf.some((permission) => hasPermission(session, permission))) {
		throw new AccessDeniedError(
			anyOf.map((permission) => `“${actionName('platform', permission)}”`),
		)
	}
	return session
}
