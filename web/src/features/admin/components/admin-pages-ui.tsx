import {
	IconActivity,
	IconBooks,
	IconDeviceMobile,
	IconHistory,
	IconKey,
	IconLock,
	IconLogin2,
	IconMailPlus,
	IconPlugConnected,
	IconRobot,
	IconShieldCheck,
	IconUsers,
	IconUsersGroup,
} from '@tabler/icons-react'

import { accessCopy } from '#/access/copy'
import { useSession } from '#/auth'

import { allowedPages, type AdminPageKey } from '../engine/admin-pages'
import { useSources } from '../hooks/use-admin'
import { useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy } from '../copy'

export const PAGE_ICONS: Record<AdminPageKey, typeof IconActivity> = {
	monitor: IconActivity,
	sources: IconPlugConnected,
	secrets: IconKey,
	library: IconBooks,
	users: IconUsers,
	groups: IconUsersGroup,
	permissions: IconShieldCheck,
	serviceAccounts: IconRobot,
	invitations: IconMailPlus,
	signIn: IconLogin2,
	apps: IconDeviceMobile,
	security: IconLock,
	audit: IconHistory,
}

export const PAGE_LABELS: Record<AdminPageKey, string> = {
	monitor: copy.nav.monitor,
	sources: copy.nav.sources,
	secrets: copy.nav.secrets,
	library: copy.nav.library,
	users: accessCopy.nav.users,
	groups: accessCopy.nav.groups,
	permissions: accessCopy.nav.permissions,
	serviceAccounts: accessCopy.nav.serviceAccounts,
	invitations: accessCopy.nav.invitations,
	signIn: accessCopy.nav.signIn,
	apps: accessCopy.nav.apps,
	security: accessCopy.nav.security,
	audit: accessCopy.nav.audit,
}

export const useAdminPages = () => {
	const session = useSession()
	const sources = useSources()
	const families = useLibraryFamilies()
	return allowedPages(session.data?.permissions ?? [], {
		sources: (sources.data?.length ?? 0) > 0,
		library: (families.data?.length ?? 0) > 0,
	})
}
