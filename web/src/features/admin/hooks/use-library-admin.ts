import { libraryAdminApi } from '../api/library-admin-api'

import { useAdminQuery } from './use-admin'

export const useLibraryFamilies = () => useAdminQuery('library-families', libraryAdminApi.families)
export const useLibraryCategories = () =>
	useAdminQuery('library-categories', libraryAdminApi.categories)
export const useLibraryEntries = () => useAdminQuery('library-entries', libraryAdminApi.entries)
