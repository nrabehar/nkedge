import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'

import { authApi, type Session } from '../api/auth-api'

export const SESSION_KEY = ['auth', 'session'] as const

export const sessionQuery = queryOptions({
	queryKey: SESSION_KEY,
	queryFn: authApi.session,
	staleTime: 30_000,
	retry: false,
})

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
	permission: string,
): Promise<Session> => {
	const session = await requireSession(queryClient, href)
	if (!hasPermission(session, permission)) throw redirect({ to: '/' })
	return session
}
