import { describe, expect, it } from 'vitest'

import { guideOf } from './steps'

describe('guideOf', () => {
	it('shows only the steps the person may do', () => {
		const guide = guideOf('owner', { copies: false, senders: false, people: false }, [
			'administer_platform',
		])
		expect(guide?.steps.map((step) => step.key)).toEqual(['copies'])
	})

	it('goes away once everything is done', () => {
		expect(guideOf('member', { channel: true }, [])).toBeUndefined()
	})

	it('leaves out a step whose state could not be read', () => {
		const guide = guideOf('member', { chart: true, channel: false }, ['use_market'])
		expect(guide?.steps).toEqual([
			{ key: 'chart', done: true },
			{ key: 'channel', done: false },
		])
	})
})
