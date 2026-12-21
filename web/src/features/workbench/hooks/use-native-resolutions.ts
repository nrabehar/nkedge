import { useQuery } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'

import { fetchNativeResolutions } from '../api/chart-api'
import { nativeResolutions, setNativeResolutions } from '../engine/resolutions'

export const useNativeResolutions = () => {
	const query = useQuery({
		queryKey: ['native-resolutions'],
		queryFn: fetchNativeResolutions,
		staleTime: 60_000,
		retry: false,
	})
	const codes = query.data
	useEffect(() => {
		if (codes) setNativeResolutions(codes.map((item) => item.code))
	}, [codes])
	return useSyncExternalStore(nativeResolutions.subscribe, nativeResolutions.get)
}
