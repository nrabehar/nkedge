import {
	MAIL_SECURITY,
	type MailInput,
	type MailSecurity,
	type MailServer,
} from '../api/notification-admin-api'

export type MailDraft = {
	host: string
	port: string
	security: MailSecurity
	user: string
	password: string
	from: string
	sendTo: string
}

const PORTS: Readonly<Record<MailSecurity, string>> = { starttls: '587', tls: '465', none: '25' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const HOST = /^[a-zA-Z0-9.:-]+$/

export const mailDraftOf = (saved: MailServer | null): MailDraft => ({
	host: saved?.host ?? '',
	port: String(saved?.port ?? PORTS.starttls),
	security: saved?.security ?? 'starttls',
	user: saved?.user ?? '',
	password: '',
	from: saved?.from ?? '',
	sendTo: '',
})

export const withSecurity = (draft: MailDraft, security: MailSecurity): MailDraft => ({
	...draft,
	security,
	port: MAIL_SECURITY.some((one) => PORTS[one] === draft.port) ? PORTS[security] : draft.port,
})

export const mailInputOf = (draft: MailDraft): MailInput | undefined => {
	const port = Number(draft.port)
	const valid =
		HOST.test(draft.host.trim()) &&
		Number.isInteger(port) &&
		port >= 1 &&
		port <= 65_535 &&
		EMAIL.test(draft.from.trim()) &&
		EMAIL.test(draft.sendTo.trim())
	if (!valid) return undefined
	return {
		host: draft.host.trim(),
		port,
		security: draft.security,
		user: draft.user.trim(),
		from: draft.from.trim(),
		sendTo: draft.sendTo.trim(),
		password: draft.password || undefined,
	}
}

export const hostsOf = (text: string): string[] =>
	text
		.split(/[\n,]/)
		.map((line) => line.trim().toLowerCase())
		.filter(Boolean)

export const hostsValid = (text: string): boolean => hostsOf(text).every((host) => HOST.test(host))
