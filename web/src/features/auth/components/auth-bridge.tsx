import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { setUnauthorizedHandler } from '$api/http-client'

import { reauthStore } from '../engine/reauth-store'
import { SESSION_KEY, useSession } from '../hooks/use-session'
import { ReauthDialog } from './reauth-dialog'

const codeOf = (payload: unknown): string | undefined =>
	typeof payload === 'object' &&
	payload !== null &&
	'code' in payload &&
	typeof payload.code === 'string'
		? payload.code
		: undefined

const PUBLIC_PATHS = ['/login', '/invite/']

export const AuthBridge = () => {
	const client = useQueryClient()
	const session = useSession()
	const navigate = useNavigate()
	const location = useLocation()
	const onPublicPage = PUBLIC_PATHS.some((path) => location.pathname.startsWith(path))
	const signedOut = session.data !== undefined && session.data.principal === null && !onPublicPage

	useEffect(() => {
		if (signedOut) void navigate({ to: '/login', search: { return_to: location.href } })
	}, [signedOut, navigate, location.href])

	useEffect(() => {
		setUnauthorizedHandler(async (payload) => {
			if (codeOf(payload) === 'reauthentication_required') return reauthStore.request()
			await client.invalidateQueries({ queryKey: SESSION_KEY })
			return false
		})
		return () => setUnauthorizedHandler(null)
	}, [client])

	return <ReauthDialog />
}
