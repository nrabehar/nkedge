import { expect, it } from 'vitest'

import { APP_POPUP, isWanted, withWanted } from './muted'

it('sends everything until something is switched off', () => {
	expect(isWanted({}, 'price', APP_POPUP)).toBe(true)
	const muted = withWanted({}, 'price', 'phone', false)
	expect(isWanted(muted, 'price', 'phone')).toBe(false)
	expect(isWanted(muted, 'signal', 'phone')).toBe(true)
	expect(isWanted(withWanted(muted, 'price', 'phone', true), 'price', 'phone')).toBe(true)
})
