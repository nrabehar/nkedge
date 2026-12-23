import { describe, expect, it } from 'vitest'

import type { AdminSource } from '../api/admin-api'
import { secretUsers, setupSteps } from './setup'

const source = (name: string, config: Record<string, string>): AdminSource => ({
	id: `00000000-0000-4000-8000-00000000000${name.length}`,
	name,
	provider: 'demo',
	config,
	enabled: true,
	instruments: 0,
	updatedAt: new Date(0),
})

describe('secretUsers', () => {
	it('maps each secret name to the sources that refer to it', () => {
		const users = secretUsers([
			source('A', {
				apiKey: '{{secret:KEY}}',
				url: 'https://x',
				password: '{{secret:PASS}}',
			}),
			source('BB', { apiKey: '{{secret:KEY}}' }),
		])
		expect(users.get('KEY')?.map((item) => item.name)).toEqual(['A', 'BB'])
		expect(users.get('PASS')?.map((item) => item.name)).toEqual(['A'])
		expect(users.has('https://x')).toBe(false)
	})

	it('lists a source once even when it uses the secret in two fields', () => {
		const users = secretUsers([source('A', { user: '{{secret:KEY}}', key: '{{secret:KEY}}' })])
		expect(users.get('KEY')).toHaveLength(1)
	})
})

describe('setupSteps', () => {
	it('marks a step done once its data exists', () => {
		const steps = setupSteps({ secrets: 2, sources: 1, instruments: 0, targets: 0, scripts: 5 })
		expect(steps.filter((step) => step.done).map((step) => step.id)).toEqual([
			'secrets',
			'source',
			'library',
		])
	})
})
