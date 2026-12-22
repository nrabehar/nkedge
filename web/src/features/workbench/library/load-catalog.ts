import { fetchLibrary } from '../api/library-api'

import { setCatalog } from './catalog'

const WAIT_MS = 1500

export const refreshCatalog = async (): Promise<void> => {
	try {
		setCatalog(await fetchLibrary())
	} catch {
		return
	}
}

export const loadCatalog = (): Promise<void> =>
	Promise.race([refreshCatalog(), new Promise<void>((resolve) => setTimeout(resolve, WAIT_MS))])
