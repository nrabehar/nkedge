import { expect, it } from 'vitest'

import { hostsOf, hostsValid, mailDraftOf, mailInputOf, withSecurity } from './mail-draft'

it('follows the usual port of a protection, but keeps a chosen one', () => {
	const draft = mailDraftOf(null)
	expect(withSecurity(draft, 'tls').port).toBe('465')
	expect(withSecurity({ ...draft, port: '2525' }, 'tls').port).toBe('2525')
})

it('gives nothing until every needed field is right', () => {
	const draft = { ...mailDraftOf(null), host: 'mail.example.com', from: 'a@example.com' }
	expect(mailInputOf(draft)).toBeUndefined()
	expect(mailInputOf({ ...draft, sendTo: 'b@example.com' })).toMatchObject({
		port: 587,
		password: undefined,
	})
})

it('reads a list of hosts', () => {
	expect(hostsOf(' Mail.local\n\n10.0.0.5 ')).toEqual(['mail.local', '10.0.0.5'])
	expect(hostsValid('http://mail.local')).toBe(false)
})
