import { describe, expect, it } from 'vitest'

import type { AuditEvent } from '../api/schemas'
import { auditSentence } from './audit-sentence'

const event = (change: Partial<AuditEvent>): AuditEvent => ({
	id: '1',
	at: new Date(0),
	actorType: 'user',
	actorId: 'u1',
	actorLabel: 'Ana',
	action: 'auth.sign_in',
	outcome: 'success',
	targetType: null,
	targetId: null,
	sessionId: null,
	ip: null,
	userAgent: null,
	requestId: null,
	details: {},
	...change,
})

describe('auditSentence', () => {
	it('tells who gave what to whom', () => {
		const given = event({
			action: 'access.granted',
			targetType: 'platform',
			targetId: 'root',
			details: { relation: 'member', subject: 'user:u2' },
			subjectLabel: 'Bao',
		})
		expect(auditSentence(given)).toEqual({
			actor: 'Ana',
			text: 'gave Bao the access “Use NkEdge”',
		})
	})

	it('never shows an identifier for something deleted', () => {
		const gone = event({
			actorLabel: null,
			action: 'access.granted',
			targetType: 'instrument',
			targetId: 'x',
			details: { relation: 'viewer', subject: 'service_account:s1' },
		})
		expect(auditSentence(gone)).toEqual({
			actor: 'A deleted person',
			text: 'gave a deleted script or integration the access “See it” on a deleted market',
		})
	})

	it('says that something created was deleted since', () => {
		const created = event({
			action: 'admin.service_account_created',
			targetType: 'service_account',
		})
		expect(auditSentence(created).text).toBe('created a script or integration, deleted since')
		expect(auditSentence({ ...created, targetLabel: 'Bot' }).text).toBe(
			'created the script or integration Bot',
		)
	})

	it('says what was refused', () => {
		const refused = event({
			action: 'access.denied',
			outcome: 'denied',
			targetType: 'platform',
			details: { permission: 'manage_signals' },
		})
		expect(auditSentence(refused).text).toBe('was refused: manage signals')
	})

	it('does not present a failure as done', () => {
		expect(auditSentence(event({ outcome: 'failure' })).text).toBe('could not sign in')
	})

	it('stays readable for an event it does not know', () => {
		expect(auditSentence(event({ action: 'admin.color_changed' })).text).toBe(
			'admin: color changed',
		)
	})
})
