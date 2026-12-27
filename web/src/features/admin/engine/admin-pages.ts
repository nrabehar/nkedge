export type AdminPageKey =
	| 'monitor'
	| 'sources'
	| 'secrets'
	| 'library'
	| 'signals'
	| 'fundamentals'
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
	| '/admin/access/users'
	| '/admin/access/groups'
	| '/admin/access/permissions'
	| '/admin/access/service-accounts'
	| '/admin/access/invitations'
	| '/admin/access/sign-in'
	| '/admin/access/apps'
	| '/admin/access/security'
	| '/admin/access/audit'

export interface AdminPage {
	key: AdminPageKey
	to: AdminPath
	section: 'data' | 'access'
	allowed: (
		can: (permission: string) => boolean,
		owns: { sources: boolean; library: boolean },
	) => boolean
}

export const ADMIN_PAGES: readonly AdminPage[] = [
	{ key: 'monitor', to: '/admin', section: 'data', allowed: (can) => can('view_monitor') },
	{
		key: 'sources',
		to: '/admin/sources',
		section: 'data',
		allowed: (can, owns) => can('manage_sources') || can('view_monitor') || owns.sources,
	},
	{
		key: 'secrets',
		to: '/admin/secrets',
		section: 'data',
		allowed: (can) => can('manage_secrets'),
	},
	{
		key: 'library',
		to: '/admin/library',
		section: 'data',
		allowed: (can, owns) => can('manage_library') || owns.library,
	},
	{
		key: 'signals',
		to: '/admin/signals',
		section: 'data',
		allowed: (can) => can('manage_signals'),
	},
	{
		key: 'fundamentals',
		to: '/admin/fundamentals',
		section: 'data',
		allowed: (can) => can('manage_fundamentals'),
	},
	{
		key: 'users',
		to: '/admin/access/users',
		section: 'access',
		allowed: (can) => can('manage_users'),
	},
	{
		key: 'groups',
		to: '/admin/access/groups',
		section: 'access',
		allowed: (can) => can('manage_access') || can('view_audit'),
	},
	{
		key: 'permissions',
		to: '/admin/access/permissions',
		section: 'access',
		allowed: (can) => can('manage_access') || can('view_audit'),
	},
	{
		key: 'serviceAccounts',
		to: '/admin/access/service-accounts',
		section: 'access',
		allowed: (can) => can('manage_integrations'),
	},
	{
		key: 'invitations',
		to: '/admin/access/invitations',
		section: 'access',
		allowed: (can) => can('manage_access'),
	},
	{
		key: 'signIn',
		to: '/admin/access/sign-in',
		section: 'access',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'apps',
		to: '/admin/access/apps',
		section: 'access',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'security',
		to: '/admin/access/security',
		section: 'access',
		allowed: (can) => can('administer_platform'),
	},
	{
		key: 'audit',
		to: '/admin/access/audit',
		section: 'access',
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
