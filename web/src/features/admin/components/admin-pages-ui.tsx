import {
	IconActivity,
	IconBell,
	IconBooks,
	IconBroadcast,
	IconBuildingBank,
	IconDeviceMobile,
	IconHistory,
	IconKey,
	IconLock,
	IconLogin2,
	IconMailPlus,
	IconPlugConnected,
	IconRobot,
	IconShieldCheck,
	IconSparkles,
	IconUsers,
	IconUsersGroup,
} from '@tabler/icons-react'

import { accessCopy } from '#/access'
import { aiCopy } from '#/ai'
import { useSession } from '#/auth'
import { fundamentalsCopy } from '#/fundamentals'
import { notificationsCopy } from '#/notifications'
import { signalsCopy } from '#/signals'

import { allowedPages, type AdminPageKey } from '../engine/admin-pages'
import { useSources } from '../hooks/use-admin'
import { useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy } from '../copy'

export const PAGE_ICONS: Record<AdminPageKey, typeof IconActivity> = {
	monitor: IconActivity,
	sources: IconPlugConnected,
	secrets: IconKey,
	library: IconBooks,
	signals: IconBroadcast,
	fundamentals: IconBuildingBank,
	ai: IconSparkles,
	notifications: IconBell,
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
	signals: signalsCopy.nav,
	fundamentals: fundamentalsCopy.nav,
	ai: aiCopy.nav,
	notifications: notificationsCopy.nav,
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
