export type AdminPageKey =
	| 'monitor'
	| 'sources'
	| 'secrets'
	| 'library'
	| 'signals'
	| 'fundamentals'
	| 'ai'
	| 'notifications'
	| 'users'
	| 'groups'
	| 'permissions'
	| 'serviceAccounts'
	| 'invitations'
	| 'signIn'
	| 'apps'
	| 'security'
	| 'audit'

type AdminPath =
	| '/admin'
	| '/admin/sources'
	| '/admin/secrets'
	| '/admin/library'
	| '/admin/signals'
	| '/admin/fundamentals'
	| '/admin/ai'
	| '/admin/notifications'
	| '/admin/access/users'
	| '/admin/access/groups'
	| '/admin/access/permissions'
	| '/admin/access/service-accounts'
	| '/admin/access/invitations'
	| '/admin/access/sign-in'
	| '/admin/access/apps'
	| '/admin/access/security'
	| '/admin/access/audit'

export const ADMIN_SECTIONS = ['markets', 'analysis', 'platform', 'people', 'security'] as const
export type AdminSection = (typeof ADMIN_SECTIONS)[number]

export interface AdminPage {
	key: AdminPageKey
	to: AdminPath
	section: AdminSection
	allowed: (
		can: (permission: string) => boolean,
		owns: { sources: boolean; library: boolean },
	) => boolean
}

export const ADMIN_PAGES: readonly AdminPage[] = [
	{ key: 'monitor', to: '/admin', section: 'markets', allowed: (can) => can('view_monitor') },
	{
		key: 'sources',
		to: '/admin/sources',
		section: 'markets',
		allowed: (can, owns) => can('manage_sources') || can('view_monitor') || owns.sources,
	},
	{
		key: 'library',
		to: '/admin/library',
		section: 'analysis',
		allowed: (can, owns) => can('manage_library') || owns.library,
	},
	{
		key: 'signals',
		to: '/admin/signals',
		section: 'analysis',
		allowed: (can) => can('manage_signals'),
	},
	{
		key: 'fundamentals',
		to: '/admin/fundamentals',
		section: 'analysis',
		allowed: (can) => can('manage_fundamentals'),
	},
	{
		key: 'ai',
		to: '/admin/ai',
		section: 'platform',
		allowed: (can) => can('manage_ai'),
	},
	{
		key: 'notifications',
		to: '/admin/notifications',
		section: 'platform',
		allowed: (can) => can('manage_integrations'),
	},
	{
		key: 'secrets',
		to: '/admin/secrets',
		section: 'platform',
		allowed: (can) => can('manage_secrets'),
	},
	{
		key: 'users',
		to: '/admin/access/users',
		section: 'people',
		allowed: (can) => can('manage_users'),
	},
	{
		key: 'groups',
		to: '/admin/access/groups',
		section: 'people',
		allowed: (can) => can('manage_access') || can('view_audit'),
	},
	{
		key: 'permissions',
		to: '/admin/access/permissions',
		section: 'people',
		allowed: (can) => can('manage_access') || can('view_audit'),
	},
	{
		key: 'invitations',
		to: '/admin/access/invitations',
		section: 'people',
		allowed: (can) => can('manage_access'),
	},
	{
		key: 'serviceAccounts',
		to: '/admin/access/service-accounts',
		section: 'people',
		allowed: (can) => can('manage_integrations'),
	},
	{
		key: 'signIn',
		to: '/admin/access/sign-in',
		section: 'security',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'apps',
		to: '/admin/access/apps',
		section: 'security',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'security',
		to: '/admin/access/security',
		section: 'security',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'audit',
		to: '/admin/access/audit',
		section: 'security',
		allowed: (can) => can('view_audit'),
	},
]

export const allowedPages = (
	permissions: readonly string[],
	owns: { sources: boolean; library: boolean },
): AdminPage[] => {
	const can = (permission: string) => permissions.includes(permission)
	return ADMIN_PAGES.filter((page) => page.allowed(can, owns))
}

export const pageSections = (
	pages: readonly AdminPage[],
): { key: AdminSection; pages: AdminPage[] }[] =>
	ADMIN_SECTIONS.map((key) => ({
		key,
		pages: pages.filter((page) => page.section === key),
	})).filter((section) => section.pages.length > 0)
