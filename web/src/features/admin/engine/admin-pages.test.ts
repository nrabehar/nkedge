import { describe, expect, it } from 'vitest'

import { allowedPages } from './admin-pages'

const none = { sources: false, library: false }

describe('allowedPages', () => {
	it('shows an auditor what they can read and nothing they cannot change', () => {
		const keys = allowedPages(['view_monitor', 'view_audit', 'open_admin'], none).map(
			(page) => page.key,
		)
		expect(keys).toEqual(['monitor', 'sources', 'groups', 'permissions', 'audit'])
	})

	it('shows sources to someone who only edits one of them', () => {
		const keys = allowedPages(['open_admin'], { sources: true, library: false }).map(
			(page) => page.key,
		)
		expect(keys).toEqual(['sources'])
	})

	it('shows signals to whoever manages them', () => {
		const keys = allowedPages(['manage_signals'], none).map((page) => page.key)
		expect(keys).toEqual(['signals'])
	})

	it('shows fundamentals to whoever manages them', () => {
		const keys = allowedPages(['manage_fundamentals'], none).map((page) => page.key)
		expect(keys).toEqual(['fundamentals'])
	})

	it('shows the owner everything', () => {
		const owner = [
			'view_monitor',
			'manage_sources',
			'manage_secrets',
			'manage_library',
			'manage_signals',
			'manage_fundamentals',
			'manage_users',
			'manage_access',
			'manage_integrations',
			'administer_platform',
			'view_audit',
		]
		expect(allowedPages(owner, none)).toHaveLength(15)
	})
})
