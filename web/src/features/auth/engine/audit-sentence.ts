import type { AuditEvent } from '../api/schemas'
import { actionName, kindName, roleName } from './plain-access'
import { words } from './words'

const text = (value: unknown): string | undefined =>
	typeof value === 'string' && value !== '' ? value : undefined

const lower = (value: string): string => value.charAt(0).toLowerCase() + value.slice(1)

const actorOf = (event: AuditEvent): string => {
	if (event.actorLabel) return event.actorLabel
	if (event.actorType === 'dev') return 'Development mode'
	if (event.actorType === 'anonymous' || !event.actorId) return 'Someone'
	return `A deleted ${lower(kindName(event.actorType))}`
}

const targetOf = (event: AuditEvent): string => {
	if (event.targetType === 'platform') return 'the whole platform'
	if (event.targetLabel) return event.targetLabel
	return event.targetType ? `a deleted ${lower(kindName(event.targetType))}` : 'something'
}

const receiverOf = (event: AuditEvent): string => {
	if (event.subjectLabel === '*') return 'everyone who signs in'
	if (event.subjectLabel) return event.subjectLabel
	const type = text(event.details.subject)?.split(':')[0]
	return type ? `a deleted ${lower(kindName(type))}` : 'someone'
}

const roleOf = (event: AuditEvent): string =>
	`“${roleName(event.targetType ?? '', text(event.details.relation) ?? '')}”`

const METHODS: Readonly<Record<string, string>> = {
	passkey: 'a passkey',
	device_key: 'their phone',
}

const methodOf = (event: AuditEvent): string => {
	const method = text(event.details.method)
	if (!method) return ''
	const known = METHODS[method] ?? words(method.replace(/^oauth:/, ''))
	return ` with ${known}`
}

const DONE: Readonly<Record<string, (event: AuditEvent) => string>> = {
	'access.granted': (event) =>
		`gave ${receiverOf(event)} the access ${roleOf(event)}${onWhat(event)}`,
	'access.revoked': (event) =>
		`removed the access ${roleOf(event)} from ${receiverOf(event)}${onWhat(event)}`,
	'account.created': () => 'created their account',
	'account.deleted': () => 'deleted their account',
	'account.device_added': () => 'added a phone',
	'account.device_removed': () => 'removed a phone',
	'account.exported': () => 'downloaded their data',
	'account.identity_linked': () => 'linked another account to sign in',
	'account.identity_unlinked': () => 'unlinked an account',
	'account.invitation_accepted': () => 'accepted an invitation',
	'account.passkey_added': () => 'added a passkey',
	'account.passkey_removed': () => 'removed a passkey',
	'account.profile_updated': () => 'changed their profile',
	'account.session_revoked': () => 'signed out one of their devices',
	'account.sessions_revoked': () => 'signed out their other devices',
	'account.token_created': () => 'created an API token',
	'account.token_revoked': () => 'revoked an API token',
	'admin.auth_settings_updated': () => 'changed the security settings',
	'admin.client_created': (event) => `added the mobile app ${targetOf(event)}`,
	'admin.client_deleted': () => 'removed a mobile app',
	'admin.client_updated': (event) => `changed the mobile app ${targetOf(event)}`,
	'admin.group_created': (event) => `created the group ${targetOf(event)}`,
	'admin.group_deleted': () => 'deleted a group',
	'admin.identity_provider_created': () => 'added a sign-in method',
	'admin.identity_provider_deleted': () => 'removed a sign-in method',
	'admin.identity_provider_updated': () => 'changed a sign-in method',
	'admin.invitation_created': () => 'created an invitation',
	'admin.invitation_revoked': () => 'cancelled an invitation',
	'admin.service_account_created': (event) =>
		event.targetLabel
			? `created the script or integration ${event.targetLabel}`
			: 'created a script or integration, deleted since',
	'admin.service_account_deleted': () => 'deleted a script’s account',
	'admin.service_account_updated': (event) => `changed ${targetOf(event)}`,
	'admin.token_created': () => 'created an API token for a script',
	'admin.token_revoked': () => 'revoked an API token',
	'admin.user_deleted': () => 'deleted someone’s account',
	'admin.user_reactivated': (event) => `reactivated ${targetOf(event)}`,
	'admin.user_signed_out': (event) => `signed ${targetOf(event)} out everywhere`,
	'admin.user_suspended': (event) => `suspended ${targetOf(event)}`,
	'auth.reauthenticated': (event) => `confirmed it was them${methodOf(event)}`,
	'auth.sign_in': (event) => `signed in${methodOf(event)}`,
	'auth.sign_out': () => 'signed out',
}

const FAILED: Readonly<Record<string, string>> = {
	'auth.sign_in': 'could not sign in',
	'auth.reauthenticated': 'could not confirm it was them',
}

function onWhat(event: AuditEvent): string {
	return event.targetType === 'platform' ? '' : ` on ${targetOf(event)}`
}

export const auditSentence = (event: AuditEvent): { actor: string; text: string } => {
	const actor = actorOf(event)
	if (event.action === 'access.denied') {
		const permission = text(event.details.permission)
		return {
			actor,
			text: permission
				? `was refused: ${lower(actionName(event.targetType ?? '', permission))}`
				: 'was refused an action',
		}
	}
	if (event.outcome !== 'success') {
		const failed = FAILED[event.action]
		if (failed) return { actor, text: failed }
		return {
			actor,
			text: `tried, without success: ${words(event.action.split('.').at(-1) ?? '')}`,
		}
	}
	return {
		actor,
		text: DONE[event.action]?.(event) ?? words(event.action.replace('.', ': ')),
	}
}
