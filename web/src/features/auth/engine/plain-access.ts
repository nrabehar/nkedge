import { words } from './words'

const KINDS: Readonly<Record<string, string>> = {
	user: 'Person',
	service_account: 'Script or integration',
	group: 'Group',
	platform: 'The whole platform',
	data_source: 'Price source',
	instrument: 'Market',
	secret: 'Secret',
	library_family: 'Script folder',
	library_entry: 'Script',
}

const ROLES: Readonly<Record<string, { name: string; hint: string }>> = {
	'platform.owner': {
		name: 'Do everything',
		hint: 'Including choosing other owners and security rules.',
	},
	'platform.access_manager': {
		name: 'Manage people',
		hint: 'Invite, suspend, and choose what others can do.',
	},
	'platform.auditor': {
		name: 'Look, without changing',
		hint: 'Sees the activity log, accounts and data collection.',
	},
	'platform.integration_manager': {
		name: 'Manage scripts and integrations',
		hint: 'Creates their accounts and tokens.',
	},
	'platform.source_manager': {
		name: 'Manage price sources',
		hint: 'Connects brokers and chooses their markets.',
	},
	'platform.secret_manager': {
		name: 'Manage secrets',
		hint: 'Adds and replaces the keys other services need.',
	},
	'platform.library_editor': {
		name: 'Edit the script library',
		hint: 'Publishes indicators and strategies for everyone.',
	},
	'platform.collection_manager': {
		name: 'Manage price collection',
		hint: 'Starts, pauses and repairs the recording of prices.',
	},
	'platform.signal_manager': {
		name: 'Manage signals',
		hint: 'Chooses which strategies publish signals.',
	},
	'platform.fundamentals_manager': {
		name: 'Manage economic data',
		hint: 'Checks the sources and changes the bias rules.',
	},
	'platform.ai_manager': {
		name: 'Manage AI providers',
		hint: 'Adds providers and follows their use.',
	},
	'platform.member': {
		name: 'Use NkEdge',
		hint: 'Sees markets, charts, signals and economic news.',
	},
	'group.manager': { name: 'Manage this group', hint: 'Chooses who belongs to it.' },
	'group.member': { name: 'Belong to this group', hint: 'Gets all the access the group has.' },
	'service_account.owner': { name: 'Own it', hint: 'Renames it and manages its tokens.' },
	'data_source.owner': { name: 'Own it', hint: 'Edits it, deletes it and shares it.' },
	'data_source.editor': { name: 'Edit it', hint: 'Changes its settings and markets.' },
	'data_source.viewer': { name: 'See it', hint: 'Sees its markets, without changing anything.' },
	'instrument.viewer': { name: 'See it', hint: 'Sees its prices and chart.' },
	'library_family.editor': { name: 'Edit it', hint: 'Publishes and changes its scripts.' },
	'library_family.viewer': { name: 'See it', hint: 'Uses its scripts on a chart.' },
}

const ACTIONS: Readonly<Record<string, string>> = {
	administer_platform: 'Change security and sign-in',
	manage_access: 'Choose what others can do',
	manage_users: 'Manage people’s accounts',
	manage_integrations: 'Manage scripts and integrations',
	view_audit: 'Read the activity log',
	manage_sources: 'Manage price sources',
	manage_secrets: 'Manage secrets',
	manage_library: 'Edit the script library',
	manage_collection: 'Manage price collection',
	manage_signals: 'Manage signals',
	manage_fundamentals: 'Manage economic data',
	manage_ai: 'Manage AI providers',
	view_monitor: 'Follow price collection',
	use_market: 'See markets and charts',
	use_library: 'Use the script library',
	use_signals: 'See signals',
	use_journal: 'Keep a trading journal',
	use_fundamentals: 'See economic news',
	use_ai: 'Use AI features',
	open_admin: 'Open the Admin area',
	grant_owner: 'Choose owners',
	grant_access_manager: 'Choose who manages people',
	grant_member: 'Add members',
	grant_manager: 'Choose its managers',
	grant: 'Share it with others',
	view: 'See it',
	find: 'Find them by name',
	manage: 'Manage it',
	manage_account: 'Change their own account',
	administer: 'Administer this account',
	edit: 'Edit it',
	delete: 'Delete it',
	write: 'Change it',
}

const sentenceCase = (value: string): string => {
	const text = words(value)
	return text.charAt(0).toUpperCase() + text.slice(1)
}

export const kindName = (type: string): string => KINDS[type] ?? sentenceCase(type)

export const roleName = (objectType: string, relation: string): string =>
	ROLES[`${objectType}.${relation}`]?.name ?? sentenceCase(relation)

export const roleHint = (objectType: string, relation: string): string | undefined =>
	ROLES[`${objectType}.${relation}`]?.hint

export const actionName = (objectType: string, permission: string): string =>
	objectType === 'platform' && permission === 'grant'
		? 'Give access to others'
		: (ACTIONS[permission] ?? sentenceCase(permission))

export const subjectName = (type: string, relation: string): string => {
	if (type === 'group' && relation === 'member') return 'Everyone in a group'
	return relation ? `${kindName(type)}: ${words(relation)}` : kindName(type)
}
