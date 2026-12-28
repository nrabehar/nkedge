import { expect, it } from 'vitest'

import { localTimes } from './local-times'

const NOW = new Date('2026-12-27T23:50:00Z')

it('writes the times of a message in the time of the reader', () => {
	const text = 'Price 1.2 at 2026-12-27 23:44 UTC. Alert: Close above.'
	expect(localTimes(text, NOW, 'Indian/Antananarivo')).toBe(
		'Price 1.2 at 02:44. Alert: Close above.',
	)
})

it('adds the day when it is another one', () => {
	expect(localTimes('at 2026-12-26 10:00 UTC', NOW, 'UTC')).toBe('at Dec 26, 10:00')
	expect(localTimes('no time here', NOW)).toBe('no time here')
})
