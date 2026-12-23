import { useQuery } from '@tanstack/react-query'

import { authApi } from '../api/auth-api'

export const useAccessModel = () =>
	useQuery({
		queryKey: ['auth', 'model'],
		queryFn: authApi.model,
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	})
